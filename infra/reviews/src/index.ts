import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import releases from '../releases.json' with { type: 'json' };
import { createHandler } from './handler.ts';

const region = process.env.AWS_REGION;
const s3 = new S3Client({ region, maxAttempts: 2 });
const ssm = new SSMClient({ region, maxAttempts: 2 });

// Read once per instance and kept in memory. A failed read is not cached, so the next call tries again.
let cached: Promise<string> | undefined;
function readKey(): Promise<string> {
  cached ??= ssm
    .send(
      new GetParameterCommand({
        Name: process.env.REVIEWS_KEY_PARAMETER,
        WithDecryption: true,
      }),
      { abortSignal: AbortSignal.timeout(3000) },
    )
    .then((out) => {
      const value = out.Parameter?.Value;
      if (!value) throw new Error('empty key');
      return value;
    })
    .catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
  return cached;
}

export const handler = createHandler({
  key: readKey,
  releases,
  put: async (key, body) => {
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.REVIEWS_BUCKET,
        Key: key,
        Body: body,
        ContentType: 'application/json',
      }),
      { abortSignal: AbortSignal.timeout(3500) },
    );
  },
});
