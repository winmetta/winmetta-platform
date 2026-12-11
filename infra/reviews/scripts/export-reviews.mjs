#!/usr/bin/env node
// Manual export of the English–Myanmar Dictionary reviews (docs/english-myanmar-dictionary.md §8).
// A dry run unless --apply (export) or --delete (retention) is given. Needs AWS credentials for the
// Win Metta account; it stops when STS says any other account. The logic is in ../src/export.ts.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { GetCallerIdentityCommand, STSClient } from '@aws-sdk/client-sts';
import { ACCOUNT_ID, runExport } from '../src/export.ts';

const USAGE = `Usage: export-reviews.mjs --release v0.1.0 [--bucket NAME] [--out DIR] [--apply] [--delete]

  --release   dictionary release tag (required)
  --bucket    reviews bucket; default: $REVIEWS_BUCKET
  --out       folder for the export files; default: exports/reviews (git-ignored)
  --apply     download completed days, write the files, then the export markers
  --delete    delete exported objects whose marker is 90+ days old (and the marker)
  Without --apply and --delete nothing is downloaded, written or deleted.
  Region: $AWS_REGION. Account is checked: ${ACCOUNT_ID} only.`;

function makeClient(bucket) {
  const region = process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION;
  const s3 = new S3Client({ region });
  const sts = new STSClient({ region });
  // Every call names the owner, so a bucket of another account fails instead of being read.
  const owner = { Bucket: bucket, ExpectedBucketOwner: ACCOUNT_ID };
  return {
    async accountId() {
      return (await sts.send(new GetCallerIdentityCommand({}))).Account ?? '';
    },
    async list(prefix) {
      const found = [];
      let token;
      do {
        const out = await s3.send(
          new ListObjectsV2Command({
            ...owner,
            Prefix: prefix,
            ContinuationToken: token,
          }),
        );
        for (const o of out.Contents ?? [])
          if (o.Key && o.LastModified)
            found.push({ key: o.Key, lastModified: o.LastModified });
        token = out.NextContinuationToken;
      } while (token);
      return found;
    },
    async get(key) {
      const out = await s3.send(new GetObjectCommand({ ...owner, Key: key }));
      return (await out.Body?.transformToString('utf8')) ?? '';
    },
    async put(key, body) {
      await s3.send(
        new PutObjectCommand({
          ...owner,
          Key: key,
          Body: body,
          ContentType: 'application/json',
        }),
      );
    },
    async delete(keys) {
      if (keys.length === 0) return;
      const out = await s3.send(
        new DeleteObjectsCommand({
          ...owner,
          Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
        }),
      );
      if (out.Errors?.length)
        throw new Error(`could not delete ${out.Errors.length} object(s)`);
    },
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      release: { type: 'string' },
      bucket: { type: 'string' },
      out: { type: 'string', default: 'exports/reviews' },
      apply: { type: 'boolean', default: false },
      delete: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help || !values.release) {
    console.log(USAGE);
    process.exit(values.help ? 0 : 2);
  }
  const bucket = values.bucket ?? process.env.REVIEWS_BUCKET ?? '';
  if (!bucket) {
    console.error('Set the bucket with --bucket or REVIEWS_BUCKET.');
    process.exit(2);
  }
  const root = path.resolve(values.out);
  const summary = await runExport({
    client: makeClient(bucket),
    output: {
      async write(relative, content) {
        const file = path.join(root, relative);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, content, { mode: 0o600 });
      },
    },
    bucket,
    release: values.release,
    apply: values.apply,
    deleteExpired: values.delete,
    log: (line) => console.log(line),
  });
  if (summary.files.length)
    console.log(
      `Files are in ${root}. They hold contributor codes: do not commit or share them.`,
    );
  if (summary.failedDays.length || summary.refusedDays.length)
    process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
