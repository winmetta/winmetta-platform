// Pulumi mocks exercise registration without credentials or any AWS calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const pulumi = require('@pulumi/pulumi');
const aws = require('@pulumi/aws');
const ts = require('typescript');
const resources = [];
pulumi.runtime.setMocks(
  {
    newResource(args) {
      resources.push(args);
      return {
        id: args.name,
        state: {
          ...args.inputs,
          name: args.inputs.name ?? args.name,
          arn: `arn:aws:test:us-east-1:000000000000:${args.name}`,
          functionUrl: 'https://synthetic.lambda-url.us-east-1.on.aws/',
        },
      };
    },
    call(args) {
      if (args.token === 'aws:index/getCallerIdentity:getCallerIdentity')
        return { accountId: '000000000000' };
      if (args.token === 'aws:index/getRegion:getRegion')
        return { region: 'us-east-1', name: 'us-east-1' };
      return args.inputs;
    },
  },
  'reviews-test',
  'test',
  false,
);

const filename = fileURLToPath(new URL('../reviews.ts', import.meta.url));
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const mod = { exports: {} };
new Function('require', 'module', 'exports', '__dirname', compiled)(
  require,
  mod,
  mod.exports,
  path.dirname(filename),
);
const { createReviews } = mod.exports;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reviews-test-'));
const bundlePath = path.join(dir, 'index.cjs');
const releasesPath = path.join(dir, 'releases.json');
fs.writeFileSync(bundlePath, '// synthetic bundle\n');
fs.writeFileSync(releasesPath, JSON.stringify({ 'v0.1.0': ['626164-0'] }));
const args = (over = {}) => ({
  provider: new aws.Provider('test', { region: 'us-east-1' }),
  concurrency: 2,
  alertTopicArn: 'arn:aws:sns:us-east-1:000000000000:synthetic-alerts',
  bucketName: 'synthetic-reviews',
  keyParameter: '/synthetic/pow-key',
  backstopDays: 180,
  bundlePath,
  releasesPath,
  ...over,
});

test('reviews infrastructure is private, write-only for the function and bounded', async () => {
  const result = createReviews(args());
  await pulumi.output(result).promise();
  const of = (type) =>
    resources.filter((r) => r.type === type).map((r) => r.inputs);
  const one = (type) => of(type)[0];
  const fn = one('aws:lambda/function:Function');
  assert.equal(fn.runtime, 'nodejs26.x');
  assert.equal(fn.timeout, 5);
  assert.equal(fn.memorySize, 128);
  assert.equal(fn.reservedConcurrentExecutions, 2);
  assert.deepEqual(fn.architectures, ['arm64']);
  assert.equal(
    fn.environment.variables.REVIEWS_KEY_PARAMETER,
    '/synthetic/pow-key',
  );
  assert.equal(one('aws:cloudwatch/logGroup:LogGroup').retentionInDays, 14);
  assert.equal(
    one('aws:lambda/functionUrl:FunctionUrl').authorizationType,
    'AWS_IAM',
  );

  const block = one('aws:s3/bucketPublicAccessBlock:BucketPublicAccessBlock');
  assert.deepEqual(
    [
      block.blockPublicAcls,
      block.blockPublicPolicy,
      block.ignorePublicAcls,
      block.restrictPublicBuckets,
    ],
    [true, true, true, true],
  );
  const rules = one(
    'aws:s3/bucketLifecycleConfiguration:BucketLifecycleConfiguration',
  ).rules;
  const expire = rules.find((r) => r.id === 'expire-reviews');
  assert.equal(expire.expiration.days, 180);
  assert.equal(expire.filter.prefix, 'reviews/');

  const policy = JSON.parse(one('aws:iam/rolePolicy:RolePolicy').policy);
  const actions = policy.Statement.map((s) => s.Action);
  assert.deepEqual(actions, [
    ['logs:CreateLogStream', 'logs:PutLogEvents'],
    's3:PutObject',
    'ssm:GetParameter',
  ]);
  assert.ok(policy.Statement.every((s) => s.Resource !== '*'));
  const put = policy.Statement.find((s) => s.Action === 's3:PutObject');
  assert.match(put.Resource, /\/reviews\/\*$/);
  const ssm = policy.Statement.find((s) => s.Action === 'ssm:GetParameter');
  assert.equal(
    ssm.Resource,
    'arn:aws:ssm:us-east-1:000000000000:parameter/synthetic/pow-key',
  );

  const alarms = of('aws:cloudwatch/metricAlarm:MetricAlarm');
  assert.deepEqual(
    alarms.map((a) => [a.metricName, a.threshold, a.period]),
    [
      ['Invocations', 5000, 86400],
      ['Throttles', 100, 86400],
    ],
  );
  assert.ok(
    alarms.every(
      (a) =>
        a.alarmActions[0].endsWith(':synthetic-alerts') &&
        a.treatMissingData === 'notBreaching',
    ),
  );
  assert.equal(
    await result.originDomain.promise(),
    'synthetic.lambda-url.us-east-1.on.aws',
  );
});

test('the parameter is never created or read by the program', () => {
  assert.equal(
    resources.filter((r) => r.type.startsWith('aws:ssm/')).length,
    0,
  );
});

test('refuses an empty releases list and a missing bundle', () => {
  const empty = path.join(dir, 'empty.json');
  fs.writeFileSync(empty, '{}');
  assert.throws(
    () => createReviews(args({ releasesPath: empty })),
    /lists no dictionary release/,
  );
  assert.throws(
    () => createReviews(args({ bundlePath: path.join(dir, 'missing.cjs') })),
    /Build the reviews bundle/,
  );
});
