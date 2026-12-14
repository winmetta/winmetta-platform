// Hosting for app.winmetta.org: a private S3 bucket behind CloudFront (origin access
// control), an ACM certificate, a Route 53 zone and the GitHub OIDC deploy role.
// Design: docs/tech-architecture.md §6-§8. Steps: docs/implementation-plan.md §4 step 3.
//
// Everything lives in one region (us-east-1), so one AWS provider covers it, including
// the CloudFront certificate, which must be requested there.
//
// The first apply is staged: ACM DNS validation needs the DreamHost delegation to be
// live. Leave `delegationConfirmed` unset (false) to create only the hosted zone, add its
// four NS records in DreamHost, check delegation, then set it to true and apply again.
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as aws from '@pulumi/aws';
import * as pulumi from '@pulumi/pulumi';

import { createAnalytics } from './analytics';
import { createBookSearch } from './book-search';
import { createFeedback } from './feedback';
import { createReviews } from './reviews';

const config = new pulumi.Config();
const domain = config.get('domain') ?? 'app.winmetta.org';
const githubRepo = config.get('githubRepo') ?? 'winmetta/winmetta-platform';
const githubEnvironment = config.get('githubEnvironment') ?? 'production';
// The start of GitHub's OIDC `sub` claim, which the deploy role's trust policy must match
// exactly. This repository uses GitHub's immutable subjects: next to the names the claim
// carries the numeric IDs of the owner (the winmetta organization) and of the repository,
// e.g. `repo:winmetta@<org id>/winmetta-platform@<repo id>`. The IDs are what cannot be
// faked: a new repository that reuses this one's name gets a different ID, so it cannot
// assume the role. The names are still part of the string, so renaming the organization or
// the repository changes the subject and deploys fail (safely) until this is updated.
// A trust policy that still uses the name-only form fails at deploy time with
// "Not authorized to perform sts:AssumeRoleWithWebIdentity".
// Read the real value with:
//   gh api repos/<owner>/<repo>/actions/oidc/customization/sub --jq .sub_claim_prefix
// and set it as the stack config `githubSubjectPrefix` (the IDs are public, not secrets).
// Update it after a rename of the organization or the repository, a transfer, or a
// deletion and re-creation. The name-based fallback below suits a repository that has
// not switched to immutable subjects.
const githubSubjectPrefix =
  config.get('githubSubjectPrefix') ?? `repo:${githubRepo}`;
const siteBucketName =
  config.get('siteBucketName') ?? 'winmetta-app-production-site';
const delegationConfirmed = config.getBoolean('delegationConfirmed') ?? false;
// The bootstrap resources (infra/bootstrap/bootstrap.sh), which the preview role reads.
const stateBucketName =
  config.get('stateBucketName') ?? 'winmetta-pulumi-state';
const stateKeyAlias = config.get('stateKeyAlias') ?? 'alias/winmetta-pulumi';

const tags = {
  project: 'winmetta-platform',
  environment: 'production',
  'managed-by': 'pulumi',
};
const provider = new aws.Provider('aws', {
  region: 'us-east-1',
  defaultTags: { tags },
});
const opts: pulumi.CustomResourceOptions = { provider };

const account = aws.getCallerIdentityOutput({}, { provider });
const oidcProviderArn = pulumi.interpolate`arn:aws:iam::${account.accountId}:oidc-provider/token.actions.githubusercontent.com`;

// --- DNS: the zone for app.winmetta.org, delegated from DreamHost ------------------
// Protected: deleting the zone would change its name servers and break the delegation.
const zone = new aws.route53.Zone(
  'zone',
  { name: domain, comment: 'app.winmetta.org (Pulumi)' },
  { provider, protect: true },
);

export const nameServers = zone.nameServers;
export const siteBucket = siteBucketName;

// --- Analytics server (Phase 4): off until `analyticsEnabled` is true --------------------
// Defined in analytics.ts. See docs/analytics.md and docs/runbook.md (analytics section).

const analyticsEnabled = config.getBoolean('analyticsEnabled') ?? false;
const analyticsResources = analyticsEnabled
  ? createAnalytics({ zone, domain, tags })
  : undefined;
export const analytics =
  analyticsResources ?? 'not created (analyticsEnabled is false)';
const feedbackEnabled = config.getBoolean('feedbackEnabled') ?? false;
if (feedbackEnabled && !delegationConfirmed)
  throw new Error('Feedback requires the site distribution.');
const feedbackConcurrency = config.getNumber('feedbackConcurrency') ?? 2;
if (![0, 1, 2].includes(feedbackConcurrency))
  throw new Error('feedbackConcurrency must be 0, 1 or 2.');
const feedbackResources = feedbackEnabled
  ? createFeedback({
      provider,
      alertTopicArn:
        analyticsResources?.alertTopicArn ??
        config.require('feedbackAlertTopicArn'),
      concurrency: feedbackConcurrency,
    })
  : undefined;
const feedbackOac = feedbackResources
  ? new aws.cloudfront.OriginAccessControl(
      'feedback',
      {
        originAccessControlOriginType: 'lambda',
        signingBehavior: 'always',
        signingProtocol: 'sigv4',
        description: 'Authenticated CloudFront access to feedback Lambda',
      },
      opts,
    )
  : undefined;
export const feedback = feedbackResources
  ? {
      topicArn: feedbackResources.topicArn,
      functionName: feedbackResources.functionName,
    }
  : 'not created (feedbackEnabled is false)';

// --- English–Myanmar Dictionary reviews (docs/english-myanmar-dictionary.md §7): off until `reviewsEnabled` ----
const reviewsEnabled = config.getBoolean('reviewsEnabled') ?? false;
if (reviewsEnabled && !delegationConfirmed)
  throw new Error('Reviews require the site distribution.');
const reviewsConcurrency = config.getNumber('reviewsConcurrency') ?? 2;
if (![0, 1, 2].includes(reviewsConcurrency))
  throw new Error('reviewsConcurrency must be 0, 1 or 2.');
const reviewsResources = reviewsEnabled
  ? createReviews({
      provider,
      alertTopicArn:
        analyticsResources?.alertTopicArn ??
        config.require('feedbackAlertTopicArn'),
      bucketName:
        config.get('reviewsBucketName') ??
        'winmetta-app-production-dictionary-reviews',
      keyParameter:
        config.get('reviewsKeyParameter') ?? '/winmetta/app/reviews/pow-key',
      concurrency: reviewsConcurrency,
      backstopDays: config.getNumber('reviewsBackstopDays') ?? 180,
    })
  : undefined;
const reviewsOac = reviewsResources
  ? new aws.cloudfront.OriginAccessControl(
      'reviews',
      {
        originAccessControlOriginType: 'lambda',
        signingBehavior: 'always',
        signingProtocol: 'sigv4',
        description: 'Authenticated CloudFront access to the reviews Lambda',
      },
      opts,
    )
  : undefined;
export const reviews = reviewsResources
  ? {
      bucket: reviewsResources.bucketName,
      functionName: reviewsResources.functionName,
    }
  : 'not created (reviewsEnabled is false)';

// --- Book search (docs/book-search.md): index bucket and Lambda behind /api/search ----
const bookSearchEnabled = config.getBoolean('bookSearchEnabled') ?? false;
if (bookSearchEnabled && !delegationConfirmed)
  throw new Error('Book search requires the site distribution.');
const bookSearchConcurrency = config.getNumber('bookSearchConcurrency') ?? 5;
if (
  !Number.isInteger(bookSearchConcurrency) ||
  bookSearchConcurrency < 0 ||
  bookSearchConcurrency > 20
)
  throw new Error('bookSearchConcurrency must be an integer from 0 to 20.');
const bookSearchResources = bookSearchEnabled
  ? createBookSearch({
      provider,
      alertTopicArn:
        analyticsResources?.alertTopicArn ??
        config.require('feedbackAlertTopicArn'),
      bucketName:
        config.get('bookSearchBucketName') ??
        'winmetta-app-production-book-search-index',
      indexVersion: config.get('bookSearchIndexVersion') ?? '',
      concurrency: bookSearchConcurrency,
      useMountedIndex: config.getBoolean('bookSearchUseMountedIndex') ?? false,
      cdnBase:
        config.get('libraryCdnBase') ?? 'https://dhamma-library.b-cdn.net',
    })
  : undefined;
const bookSearchOac = bookSearchResources
  ? new aws.cloudfront.OriginAccessControl(
      'book-search',
      {
        originAccessControlOriginType: 'lambda',
        signingBehavior: 'always',
        signingProtocol: 'sigv4',
        description:
          'Authenticated CloudFront access to the book-search Lambda',
      },
      opts,
    )
  : undefined;
export const bookSearch = bookSearchResources
  ? {
      bucket: bookSearchResources.bucketName,
      functionName: bookSearchResources.functionName,
    }
  : 'not created (bookSearchEnabled is false)';

// --- Site bucket: private, versioned, readable only through CloudFront --------------
const bucket = new aws.s3.Bucket(
  'site',
  { bucket: siteBucketName },
  { provider, protect: true },
);
// S3 rejects bucket-configuration calls made at the same time (OperationAborted), and
// Pulumi runs independent resources in parallel, so chain them one after another.
const ownership = new aws.s3.BucketOwnershipControls(
  'site',
  { bucket: bucket.id, rule: { objectOwnership: 'BucketOwnerEnforced' } },
  opts,
);
const publicAccessBlock = new aws.s3.BucketPublicAccessBlock(
  'site',
  {
    bucket: bucket.id,
    blockPublicAcls: true,
    ignorePublicAcls: true,
    blockPublicPolicy: true,
    restrictPublicBuckets: true,
  },
  { provider, dependsOn: [ownership] },
);
const encryption = new aws.s3.BucketServerSideEncryptionConfiguration(
  'site',
  {
    bucket: bucket.id,
    rules: [
      {
        applyServerSideEncryptionByDefault: { sseAlgorithm: 'AES256' },
        bucketKeyEnabled: true,
      },
    ],
  },
  { provider, dependsOn: [publicAccessBlock] },
);
// Versioning gives a way back from a bad upload. The lifecycle rule below only expires
// noncurrent versions (replaced or deleted objects). A hashed file that is no longer
// referenced but is still current is never expired by age, so the deploy workflow must
// prune those itself, about a week after they stop being referenced (plan step 5).
const versioning = new aws.s3.BucketVersioning(
  'site',
  { bucket: bucket.id, versioningConfiguration: { status: 'Enabled' } },
  { provider, dependsOn: [encryption] },
);
const lifecycle = new aws.s3.BucketLifecycleConfiguration(
  'site',
  {
    bucket: bucket.id,
    rules: [
      {
        id: 'expire-old-versions',
        status: 'Enabled',
        filter: {},
        noncurrentVersionExpiration: { noncurrentDays: 30 },
        abortIncompleteMultipartUpload: { daysAfterInitiation: 7 },
      },
    ],
  },
  { provider, dependsOn: [versioning] },
);

// --- CloudFront ---------------------------------------------------------------------
const originAccessControl = new aws.cloudfront.OriginAccessControl(
  'site',
  {
    name: 'winmetta-app-site',
    description: 'CloudFront access to the private site bucket',
    originAccessControlOriginType: 's3',
    signingBehavior: 'always',
    signingProtocol: 'sigv4',
  },
  opts,
);

// Maps directory URLs to index.html and adds the trailing slash (see the file's header).
const viewerRequest = new aws.cloudfront.Function(
  'viewer-request',
  {
    name: 'winmetta-app-viewer-request',
    runtime: 'cloudfront-js-2.0',
    comment: 'Directory index and trailing-slash redirect',
    publish: true,
    code: fs.readFileSync(
      path.join(__dirname, 'functions', 'viewer-request.js'),
      'utf8',
    ),
  },
  opts,
);

// Security headers only. Indexing is controlled by PUBLIC_ALLOW_INDEXING in the build
// (meta tag and robots.txt), never by a CloudFront header, so the two cannot disagree.
// No Content-Security-Policy yet: add one only after testing it against the built site.
const headersPolicy = new aws.cloudfront.ResponseHeadersPolicy(
  'security-headers',
  {
    name: 'winmetta-app-security-headers',
    comment: 'Security headers for app.winmetta.org',
    securityHeadersConfig: {
      strictTransportSecurity: {
        accessControlMaxAgeSec: 31536000,
        includeSubdomains: false,
        preload: false,
        override: true,
      },
      contentTypeOptions: { override: true },
      frameOptions: { frameOption: 'DENY', override: true },
      referrerPolicy: {
        referrerPolicy: 'strict-origin-when-cross-origin',
        override: true,
      },
    },
    customHeadersConfig: {
      items: [
        {
          header: 'Permissions-Policy',
          // The clock requests location only after the visitor opts in; deny it to cross-origin frames.
          value: 'camera=(), microphone=(), geolocation=(self)',
          override: true,
        },
      ],
    },
  },
  opts,
);

// AWS-managed cache policy: compression on, and the origin's Cache-Control decides the
// TTL (immutable for hashed files, short for HTML; see the deploy workflow).
const cachingOptimized = aws.cloudfront.getCachePolicyOutput(
  { name: 'Managed-CachingOptimized' },
  { provider },
);

// Book search: refuse cross-site requests at the edge, and cache results by query string for
// five minutes (the Lambda sends Cache-Control: public, max-age=300 for good answers only).
const bookSearchGuard = bookSearchResources
  ? new aws.cloudfront.Function(
      'book-search-guard',
      {
        name: 'winmetta-app-book-search-guard',
        runtime: 'cloudfront-js-2.0',
        comment: 'Refuse cross-site and non-GET requests to /api/search',
        publish: true,
        code: fs.readFileSync(
          path.join(__dirname, 'functions', 'book-search-guard.js'),
          'utf8',
        ),
      },
      opts,
    )
  : undefined;
const bookSearchCachePolicy = bookSearchResources
  ? new aws.cloudfront.CachePolicy(
      'book-search',
      {
        name: 'winmetta-app-book-search',
        comment:
          'Book search results, keyed by query string, no cookies or headers',
        defaultTtl: 300,
        minTtl: 0,
        maxTtl: 3600,
        parametersInCacheKeyAndForwardedToOrigin: {
          cookiesConfig: { cookieBehavior: 'none' },
          headersConfig: { headerBehavior: 'none' },
          queryStringsConfig: { queryStringBehavior: 'all' },
          enableAcceptEncodingGzip: true,
          enableAcceptEncodingBrotli: true,
        },
      },
      opts,
    )
  : undefined;

const originId = 'site-bucket';
let distribution: aws.cloudfront.Distribution | undefined;
let certificateArn: pulumi.Output<string> | undefined;
let deployRoleArn: pulumi.Output<string> | undefined;

if (delegationConfirmed) {
  // --- ACM certificate, validated through Route 53 -----------------------------------
  const siteCertificate = new aws.acm.Certificate(
    'site',
    { domainName: domain, validationMethod: 'DNS' },
    opts,
  );
  // One domain name, so there is exactly one validation record.
  const validationOption = siteCertificate.domainValidationOptions.apply(
    (options) => {
      const first = options[0];
      if (!first) throw new Error('ACM returned no DNS validation option');
      return first;
    },
  );
  const validationRecord = new aws.route53.Record(
    'cert-validation',
    {
      zoneId: zone.zoneId,
      name: validationOption.resourceRecordName,
      type: validationOption.resourceRecordType,
      records: [validationOption.resourceRecordValue],
      ttl: 300,
      allowOverwrite: true,
    },
    opts,
  );
  const validation = new aws.acm.CertificateValidation(
    'site',
    {
      certificateArn: siteCertificate.arn,
      validationRecordFqdns: [validationRecord.fqdn],
    },
    opts,
  );
  certificateArn = validation.certificateArn;

  distribution = new aws.cloudfront.Distribution(
    'site',
    {
      enabled: true,
      comment: domain,
      aliases: [domain],
      httpVersion: 'http2and3',
      isIpv6Enabled: true,
      // Readers are worldwide, including Myanmar, and PriceClass_100 leaves out Asia.
      priceClass: 'PriceClass_All',
      origins: [
        ...(feedbackResources && feedbackOac
          ? [
              {
                originId: 'feedback',
                domainName: feedbackResources.originDomain,
                originAccessControlId: feedbackOac.id,
                customOriginConfig: {
                  httpPort: 80,
                  httpsPort: 443,
                  originProtocolPolicy: 'https-only',
                  originSslProtocols: ['TLSv1.2'],
                },
              },
            ]
          : []),
        ...(reviewsResources && reviewsOac
          ? [
              {
                originId: 'reviews',
                domainName: reviewsResources.originDomain,
                originAccessControlId: reviewsOac.id,
                customOriginConfig: {
                  httpPort: 80,
                  httpsPort: 443,
                  originProtocolPolicy: 'https-only',
                  originSslProtocols: ['TLSv1.2'],
                },
              },
            ]
          : []),
        ...(bookSearchResources && bookSearchOac
          ? [
              {
                originId: 'book-search',
                domainName: bookSearchResources.originDomain,
                originAccessControlId: bookSearchOac.id,
                customOriginConfig: {
                  httpPort: 80,
                  httpsPort: 443,
                  originProtocolPolicy: 'https-only',
                  originSslProtocols: ['TLSv1.2'],
                },
              },
            ]
          : []),
        {
          originId,
          domainName: bucket.bucketRegionalDomainName,
          originAccessControlId: originAccessControl.id,
        },
      ],
      orderedCacheBehaviors: [
        ...(feedbackResources
          ? [
              {
                pathPattern: '/api/feedback',
                targetOriginId: 'feedback',
                viewerProtocolPolicy: 'https-only',
                allowedMethods: [
                  'GET',
                  'HEAD',
                  'OPTIONS',
                  'PUT',
                  'PATCH',
                  'POST',
                  'DELETE',
                ],
                cachedMethods: ['GET', 'HEAD'],
                // OAC uses the viewer payload hash when signing POST requests. AWS rejects
                // explicitly allowlisting this header in an origin request policy. The
                // managed CachingDisabled policy forwards no cookies or query strings.
                cachePolicyId: '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
                responseHeadersPolicyId: headersPolicy.id,
              },
            ]
          : []),
        // The challenge is a GET and the review a POST; both are IAM-signed by the origin access control.
        ...(reviewsResources
          ? ['/api/reviews', '/api/reviews/challenge'].map((pathPattern) => ({
              pathPattern,
              targetOriginId: 'reviews',
              viewerProtocolPolicy: 'https-only',
              allowedMethods: [
                'GET',
                'HEAD',
                'OPTIONS',
                'PUT',
                'PATCH',
                'POST',
                'DELETE',
              ],
              cachedMethods: ['GET', 'HEAD'],
              // Managed CachingDisabled: no cookies or query strings, and nothing cached.
              cachePolicyId: '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
              responseHeadersPolicyId: headersPolicy.id,
            }))
          : []),
        ...(bookSearchResources && bookSearchGuard && bookSearchCachePolicy
          ? ['/api/search', '/api/search/*'].map((pathPattern) => ({
              pathPattern,
              targetOriginId: 'book-search',
              viewerProtocolPolicy: 'https-only',
              allowedMethods: ['GET', 'HEAD'],
              cachedMethods: ['GET', 'HEAD'],
              cachePolicyId: bookSearchCachePolicy.id,
              responseHeadersPolicyId: headersPolicy.id,
              compress: true,
              functionAssociations: [
                {
                  eventType: 'viewer-request',
                  functionArn: bookSearchGuard.arn,
                },
              ],
            }))
          : []),
      ],
      defaultCacheBehavior: {
        targetOriginId: originId,
        viewerProtocolPolicy: 'redirect-to-https',
        allowedMethods: ['GET', 'HEAD', 'OPTIONS'],
        cachedMethods: ['GET', 'HEAD'],
        cachePolicyId: cachingOptimized.id,
        responseHeadersPolicyId: headersPolicy.id,
        compress: true,
        functionAssociations: [
          { eventType: 'viewer-request', functionArn: viewerRequest.arn },
        ],
      },
      // With origin access control and no s3:ListBucket, S3 answers 403 for a missing
      // key, so both 403 and 404 serve the site's own 404 page with a real 404 status.
      customErrorResponses: [
        {
          errorCode: 403,
          responseCode: 404,
          responsePagePath: '/404.html',
          errorCachingMinTtl: 10,
        },
        {
          errorCode: 404,
          responseCode: 404,
          responsePagePath: '/404.html',
          errorCachingMinTtl: 10,
        },
      ],
      restrictions: { geoRestriction: { restrictionType: 'none' } },
      viewerCertificate: {
        acmCertificateArn: validation.certificateArn,
        sslSupportMethod: 'sni-only',
        minimumProtocolVersion: 'TLSv1.2_2021',
      },
    },
    opts,
  );

  // Only this distribution may read the bucket.
  new aws.s3.BucketPolicy(
    'site',
    {
      bucket: bucket.id,
      policy: pulumi.jsonStringify({
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'AllowCloudFrontRead',
            Effect: 'Allow',
            Principal: { Service: 'cloudfront.amazonaws.com' },
            Action: 's3:GetObject',
            Resource: pulumi.interpolate`${bucket.arn}/*`,
            Condition: { StringEquals: { 'AWS:SourceArn': distribution.arn } },
          },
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
    { provider, dependsOn: [lifecycle] },
  );

  // Alias records (IPv4 and IPv6) to the distribution. Z2FDTNDATAQYW2 is the fixed hosted
  // zone ID that every CloudFront distribution uses.
  for (const type of ['A', 'AAAA']) {
    new aws.route53.Record(
      `alias-${type}`,
      {
        zoneId: zone.zoneId,
        name: domain,
        type,
        aliases: [
          {
            name: distribution.domainName,
            zoneId: 'Z2FDTNDATAQYW2',
            evaluateTargetHealth: false,
          },
        ],
      },
      opts,
    );
  }

  if (feedbackResources) {
    for (const [name, action] of [
      ['feedback-url', 'lambda:InvokeFunctionUrl'],
      ['feedback-invoke', 'lambda:InvokeFunction'],
    ] as const) {
      new aws.lambda.Permission(
        name,
        {
          function: feedbackResources.functionResource.name,
          action,
          principal: 'cloudfront.amazonaws.com',
          sourceArn: distribution.arn,
          ...(action === 'lambda:InvokeFunctionUrl'
            ? { functionUrlAuthType: 'AWS_IAM' }
            : { invokedViaFunctionUrl: true }),
        },
        opts,
      );
    }
  }

  if (reviewsResources) {
    for (const [name, action] of [
      ['reviews-url', 'lambda:InvokeFunctionUrl'],
      ['reviews-invoke', 'lambda:InvokeFunction'],
    ] as const) {
      new aws.lambda.Permission(
        name,
        {
          function: reviewsResources.functionResource.name,
          action,
          principal: 'cloudfront.amazonaws.com',
          sourceArn: distribution.arn,
          ...(action === 'lambda:InvokeFunctionUrl'
            ? { functionUrlAuthType: 'AWS_IAM' }
            : { invokedViaFunctionUrl: true }),
        },
        opts,
      );
    }
  }

  if (bookSearchResources) {
    for (const [name, action] of [
      ['book-search-url', 'lambda:InvokeFunctionUrl'],
      ['book-search-invoke', 'lambda:InvokeFunction'],
    ] as const) {
      new aws.lambda.Permission(
        name,
        {
          function: bookSearchResources.functionResource.name,
          action,
          principal: 'cloudfront.amazonaws.com',
          sourceArn: distribution.arn,
          ...(action === 'lambda:InvokeFunctionUrl'
            ? { functionUrlAuthType: 'AWS_IAM' }
            : { invokedViaFunctionUrl: true }),
        },
        opts,
      );
    }
  }

  // --- Deploy role for GitHub Actions (OIDC, no stored keys) --------------------------
  // Trusts only this repository's `production` environment. It can sync the site bucket
  // and invalidate this one distribution, nothing else. The Pulumi preview role is
  // separate, see the preview role below.
  const deployRole = new aws.iam.Role(
    'deploy',
    {
      name: 'winmetta-app-deploy',
      description:
        'GitHub Actions deploy of app.winmetta.org (production environment only)',
      maxSessionDuration: 3600,
      assumeRolePolicy: pulumi.jsonStringify({
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { Federated: oidcProviderArn },
            Action: 'sts:AssumeRoleWithWebIdentity',
            Condition: {
              StringEquals: {
                'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
                'token.actions.githubusercontent.com:sub': `${githubSubjectPrefix}:environment:${githubEnvironment}`,
              },
            },
          },
        ],
      }),
    },
    opts,
  );
  new aws.iam.RolePolicy(
    'deploy',
    {
      role: deployRole.id,
      policy: pulumi.jsonStringify({
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'ListSiteBucket',
            Effect: 'Allow',
            Action: [
              's3:ListBucket',
              's3:GetBucketLocation',
              's3:ListBucketMultipartUploads',
            ],
            Resource: bucket.arn,
          },
          {
            Sid: 'WriteSiteObjects',
            Effect: 'Allow',
            // AbortMultipartUpload lets `aws s3 sync` clean up a failed large upload.
            Action: [
              's3:PutObject',
              's3:GetObject',
              's3:DeleteObject',
              's3:AbortMultipartUpload',
            ],
            Resource: pulumi.interpolate`${bucket.arn}/*`,
          },
          {
            Sid: 'InvalidateDistribution',
            Effect: 'Allow',
            Action: [
              'cloudfront:CreateInvalidation',
              'cloudfront:GetInvalidation',
            ],
            Resource: distribution.arn,
          },
        ],
      }),
    },
    opts,
  );
  deployRoleArn = deployRole.arn;
}

// --- Pulumi preview role for pull requests (OIDC, read-only, no stored keys) ----------
// The "Pulumi preview" workflow runs `pulumi preview` on pull requests that touch
// infra/. A pull request has no environment, so its token's subject ends in
// `:pull_request`. Fork pull requests get no OIDC token at all. The role can only read
// the Pulumi state, decrypt the stack's data key with the KMS key (even a stack with no
// secrets keeps an encrypted data key) and read the two CloudFront data sources the
// program uses. It cannot change anything and cannot read the site or other resources.
// It has no s3:PutObject or s3:DeleteObject on the state bucket on purpose. Pulumi's docs
// list `preview` among the operations that need them (for the stack lock), but a preview
// without --refresh takes no lock and writes nothing: the first run of the workflow
// (pull request 7) succeeded with this read-only role, and the versioned state bucket
// shows no object written during that run. Granting write access would let any pull
// request from a branch of this repository create or hold a lock and block `pulumi up`.
// Trust is wide on purpose: the subject `<prefix>:pull_request` matches any pull request
// of this repository, including one that edits the workflow. That is harmless while the
// stack has no secrets (Phase 2 has none), since the role can only read the state and
// decrypt a data key with nothing sensitive behind it. Revisit it before a secret is
// added to the stack (for example by trusting only a protected branch or an environment).
// If a future preview needs the lock (for example with --refresh), add the write
// permissions on the `.pulumi/locks/` prefix only, and weigh that risk first.
const stateKey = aws.kms.getKeyOutput({ keyId: stateKeyAlias }, { provider });
const previewRole = new aws.iam.Role(
  'preview',
  {
    name: 'winmetta-app-pulumi-preview',
    description:
      'GitHub Actions pulumi preview on pull requests (read-only on the Pulumi state)',
    maxSessionDuration: 3600,
    assumeRolePolicy: pulumi.jsonStringify({
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Principal: { Federated: oidcProviderArn },
          Action: 'sts:AssumeRoleWithWebIdentity',
          Condition: {
            StringEquals: {
              'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
              'token.actions.githubusercontent.com:sub': `${githubSubjectPrefix}:pull_request`,
            },
          },
        },
      ],
    }),
  },
  opts,
);
new aws.iam.RolePolicy(
  'preview',
  {
    role: previewRole.id,
    policy: pulumi.jsonStringify({
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'ReadPulumiStateBucket',
          Effect: 'Allow',
          Action: ['s3:ListBucket', 's3:GetBucketLocation'],
          Resource: `arn:aws:s3:::${stateBucketName}`,
        },
        {
          Sid: 'ReadPulumiState',
          Effect: 'Allow',
          Action: 's3:GetObject',
          Resource: `arn:aws:s3:::${stateBucketName}/*`,
        },
        {
          Sid: 'DecryptStackKey',
          Effect: 'Allow',
          Action: ['kms:Decrypt', 'kms:DescribeKey'],
          Resource: stateKey.arn,
        },
        {
          // The analytics program (analytics.ts) reads the public Amazon Linux AMI
          // parameter to pick the image; a preview of a stack with analyticsEnabled needs it.
          Sid: 'ReadPublicAmiParameter',
          Effect: 'Allow',
          Action: 'ssm:GetParameter',
          Resource:
            'arn:aws:ssm:us-east-1::parameter/aws/service/ami-amazon-linux-latest/*',
        },
        {
          Sid: 'ReadCloudFrontCachePolicies',
          Effect: 'Allow',
          Action: ['cloudfront:GetCachePolicy', 'cloudfront:ListCachePolicies'],
          Resource: '*',
        },
      ],
    }),
  },
  opts,
);
export const previewRoleArn = previewRole.arn;

const pending = 'not created yet (delegationConfirmed is false)';
export const distributionId = distribution ? distribution.id : pending;
export const distributionDomain = distribution
  ? distribution.domainName
  : pending;
export const certificate = certificateArn ?? pending;
export const deployRole = deployRoleArn ?? pending;
export const url = delegationConfirmed ? `https://${domain}/` : pending;
