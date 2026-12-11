// The English–Myanmar Dictionary review service (docs/english-myanmar-dictionary.md §7): a private S3
// bucket for one object per review, and a Lambda behind an IAM-authenticated Function URL that
// CloudFront reaches at /api/reviews. Created only when the stack sets `reviewsEnabled`. Nothing here is
// applied by CI. The proof-of-work key is a Parameter Store SecureString that Pulumi refers to by name
// only: its value never enters code, config or state, and this program never creates or reads it.
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as aws from '@pulumi/aws';
import * as pulumi from '@pulumi/pulumi';

interface ReviewsArgs {
  provider: aws.Provider;
  alertTopicArn: pulumi.Input<string>;
  bucketName: string;
  /** The Parameter Store name of the proof-of-work key, with its leading slash. */
  keyParameter: string;
  concurrency: number;
  /** Days after creation when any review object expires: the backstop of §8.3 (to be confirmed). */
  backstopDays: number;
  /** Only for tests: the built bundle and the releases file. */
  bundlePath?: string;
  releasesPath?: string;
}

const tags = { component: 'reviews' };

function createBucket(args: ReviewsArgs) {
  const { provider } = args;
  const bucket = new aws.s3.Bucket(
    'reviews',
    { bucket: args.bucketName, tags },
    { provider, protect: true },
  );
  const block = new aws.s3.BucketPublicAccessBlock(
    'reviews',
    {
      bucket: bucket.id,
      blockPublicAcls: true,
      blockPublicPolicy: true,
      ignorePublicAcls: true,
      restrictPublicBuckets: true,
    },
    { provider },
  );
  const encryption = new aws.s3.BucketServerSideEncryptionConfiguration(
    'reviews',
    {
      bucket: bucket.id,
      rules: [
        { applyServerSideEncryptionByDefault: { sseAlgorithm: 'AES256' } },
      ],
    },
    { provider },
  );
  const policy = new aws.s3.BucketPolicy(
    'reviews',
    {
      bucket: bucket.id,
      policy: pulumi.jsonStringify({
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'DenyInsecureTransport',
            Effect: 'Deny',
            Principal: '*',
            Action: 's3:*',
            Resource: [bucket.arn, pulumi.interpolate`${bucket.arn}/*`],
            Condition: { Bool: { 'aws:SecureTransport': 'false' } },
          },
        ],
      }),
    },
    { provider, dependsOn: [block] },
  );
  // The backstop: a lapsed export cannot keep reviews forever. The 90-day deletion after an export is
  // done by the export script, not by a lifecycle rule (§8.3).
  const lifecycle = new aws.s3.BucketLifecycleConfiguration(
    'reviews',
    {
      bucket: bucket.id,
      rules: [
        {
          id: 'expire-reviews',
          status: 'Enabled',
          filter: { prefix: 'reviews/' },
          expiration: { days: args.backstopDays },
        },
        {
          id: 'abort-incomplete-uploads',
          status: 'Enabled',
          filter: { prefix: '' },
          abortIncompleteMultipartUpload: { daysAfterInitiation: 1 },
        },
      ],
    },
    { provider },
  );
  return { bucket, dependsOn: [block, encryption, policy, lifecycle] };
}

export function createReviews(args: ReviewsArgs) {
  const { provider, alertTopicArn, concurrency } = args;
  const opts = { provider };
  const { bucket, dependsOn } = createBucket(args);
  const log = new aws.cloudwatch.LogGroup(
    'reviews',
    {
      name: '/aws/lambda/winmetta-app-reviews',
      retentionInDays: 14,
      tags,
    },
    opts,
  );
  const identity = aws.getCallerIdentityOutput({}, opts);
  const region = aws.getRegionOutput({}, opts);
  const keyArn = pulumi.interpolate`arn:aws:ssm:${region.region}:${identity.accountId}:parameter${args.keyParameter}`;
  const role = new aws.iam.Role(
    'reviews',
    {
      assumeRolePolicy: aws.iam.assumeRolePolicyForPrincipal({
        Service: 'lambda.amazonaws.com',
      }),
      tags,
    },
    opts,
  );
  const policy = new aws.iam.RolePolicy(
    'reviews',
    {
      role: role.id,
      policy: pulumi.jsonStringify({
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Action: ['logs:CreateLogStream', 'logs:PutLogEvents'],
            Resource: pulumi.interpolate`${log.arn}:*`,
          },
          // Write only, and only under reviews/: a compromised endpoint cannot read what was written,
          // and it cannot touch the export markers.
          {
            Effect: 'Allow',
            Action: 's3:PutObject',
            Resource: pulumi.interpolate`${bucket.arn}/reviews/*`,
          },
          // The one parameter, and nothing else in Parameter Store.
          { Effect: 'Allow', Action: 'ssm:GetParameter', Resource: keyArn },
        ],
      }),
    },
    opts,
  );
  const bundle =
    args.bundlePath ?? path.join(__dirname, '../reviews/dist/index.cjs');
  if (!fs.existsSync(bundle))
    throw new Error(
      'Build the reviews bundle with npm run reviews:build before previewing enabled reviews.',
    );
  const releasesFile =
    args.releasesPath ?? path.join(__dirname, '../reviews/releases.json');
  if (
    Object.keys(JSON.parse(fs.readFileSync(releasesFile, 'utf8'))).length === 0
  )
    throw new Error(
      'infra/reviews/releases.json lists no dictionary release: run npm run reviews:releases first, then build.',
    );
  const fn = new aws.lambda.Function(
    'reviews',
    {
      name: 'winmetta-app-reviews',
      role: role.arn,
      runtime: 'nodejs26.x',
      architectures: ['arm64'],
      handler: 'index.handler',
      memorySize: 128,
      timeout: 5,
      reservedConcurrentExecutions: concurrency,
      code: new pulumi.asset.AssetArchive({
        'index.cjs': new pulumi.asset.FileAsset(bundle),
      }),
      environment: {
        variables: {
          REVIEWS_BUCKET: bucket.bucket,
          REVIEWS_KEY_PARAMETER: args.keyParameter,
        },
      },
      tags,
    },
    { provider, dependsOn: [policy, log, ...dependsOn] },
  );
  const url = new aws.lambda.FunctionUrl(
    'reviews',
    { functionName: fn.name, authorizationType: 'AWS_IAM' },
    opts,
  );
  // Invocations: a normal day is about 2,000 (a challenge and a submit per review). Throttles: the kill
  // switch (concurrency 0) also trips this one, so the runbook says so. Both numbers are estimates.
  const alarm = (name: string, metricName: string, threshold: number) =>
    new aws.cloudwatch.MetricAlarm(
      name,
      {
        namespace: 'AWS/Lambda',
        metricName,
        statistic: 'Sum',
        period: 86400,
        evaluationPeriods: 1,
        threshold,
        comparisonOperator: 'GreaterThanOrEqualToThreshold',
        dimensions: { FunctionName: fn.name },
        treatMissingData: 'notBreaching',
        alarmActions: [alertTopicArn],
        tags,
      },
      opts,
    );
  const invocations = alarm('reviews-invocations', 'Invocations', 5000);
  const throttles = alarm('reviews-throttles', 'Throttles', 100);
  return {
    functionResource: fn,
    bucketName: bucket.bucket,
    functionName: fn.name,
    alarmNames: [invocations.name, throttles.name],
    originDomain: url.functionUrl.apply((value) => new URL(value).hostname),
  };
}
