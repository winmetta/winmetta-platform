# English–Myanmar Dictionary review service

A Node.js 26 Lambda handler for the dictionary's review feature. Design, request
format and abuse controls:
[docs/english-myanmar-dictionary.md](../../docs/english-myanmar-dictionary.md)
§4, §7 and §8. Infrastructure: `../pulumi/reviews.ts`. It is disabled unless the
Pulumi stack sets `reviewsEnabled`, and no resource has been applied.

Two routes behind one IAM-authenticated Function URL: `GET /api/reviews/challenge`
returns a signed proof-of-work token, and `POST /api/reviews` checks the fields, the
token and the work, then writes one object per review. The function never logs.

From the repository root, after `npm ci`:

```bash
npm ci --prefix infra/reviews
npm run reviews:typecheck
npm run reviews:test
npm run reviews:build
```

The tests use synthetic requests with injected key, release and write functions, so
they need no AWS and no credentials. The browser side of the same contract is
`apps/web/src/lib/english-dictionary/` (`review.ts`, `pow.ts`, `reviews-client.ts`);
the handler imports it, so the two cannot drift apart.

## Releases it accepts

A review must name a dictionary release and a sense that exists in it. `releases.json`
lists the sense IDs by release tag. It is committed as `{}` (every review is then
refused, and Pulumi refuses to preview an enabled stack). Fill it from the data
repository's web files (`python3 -m src.web_files`) before building:

```bash
npm run reviews:releases -- ../english-myanmar-dictionary-data/dist/web-v0.1.0
npm run reviews:build
```

The pull-request preview builds the bundle in CI, so before enabling the stack, commit the
filled `releases.json` (public sense IDs only), and keep it in step with the release.

## Runtime

Environment: `REVIEWS_BUCKET`, `REVIEWS_KEY_PARAMETER` (the Parameter Store name of the
proof-of-work key). The key's value is set outside Pulumi by an authorized person; the
steps are in the private operations runbook. If the key cannot be read, the endpoint
answers 503 and writes nothing.
