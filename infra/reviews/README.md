# English–Myanmar Dictionary review service

A Node.js 26 Lambda handler for the dictionary's review feature. Design, request
format and abuse controls:
[docs/english-myanmar-dictionary.md](../../docs/english-myanmar-dictionary.md)
§4, §7 and §8. Infrastructure: `../pulumi/reviews.ts`. It is disabled unless the
Pulumi stack sets `reviewsEnabled`. The production stack sets it and the service was applied on
2026-12-11; the web page's review features stay off until `PUBLIC_DICTIONARY_REVIEWS` is set at
build time.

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

## Exporting the reviews

`scripts/export-reviews.mjs` (logic in `src/export.ts`) is the manual export of
[docs/english-myanmar-dictionary.md](../../docs/english-myanmar-dictionary.md) §8. An authorized
person runs it every couple of weeks and passes the files on; reviewers need no AWS access. It
never runs in CI and nothing schedules it.

```bash
export REVIEWS_BUCKET=...   # the private reviews bucket; the name is in the operations runbook
npm run reviews:export -- --release v0.1.0                  # dry run (also: just reviews-export v0.1.0)
npm run reviews:export -- --release v0.1.0 --apply          # export, then write markers
npm run reviews:export -- --release v0.1.0 --delete         # retention: delete 90+ days after export
```

- **Dry run by default.** Without `--apply` and `--delete` it lists and prints, and downloads,
  writes and deletes nothing. The `just` recipe is the dry run only, because the other two modes
  change the bucket.
- **Account check.** Before anything else it asks STS for the caller's account and stops unless
  it is `591129296650` (`winmetta`); every S3 call also names that account as the expected bucket
  owner. Sign-in steps are in the private runbook. The bucket comes from `--bucket` or
  `REVIEWS_BUCKET`, never from the code.
- **Incremental by completed UTC day.** A day is exported once it is 15 minutes past midnight UTC.
  The current day is never exported. A day with a marker `exported/<release>/<yyyy-mm-dd>` is
  skipped.
- **Output** in `exports/reviews/<release>/<first day>_<last day>.jsonl` and `.csv` (git-ignored,
  mode 0600; they hold contributor codes and reviewers' text, so never commit or post them).
  Every row is one stored review plus `superseded` and `superseded_by` (the latest review per
  contributor, sense and release is current, so a retry that wrote a second object is deduped
  too) and `flags`, prompts for a person to read: `disagreement`, `contradictory-verdicts`,
  `same-verdict-run`, `same-text-many`, `burst-same-second`, `many-in-a-minute`, `short-text`,
  `text-same-as-shown`. Nothing is dropped. Thresholds are constants in `src/export.ts`. Dedupe
  and flags look only at the days in that run: a review that revises one exported in an earlier
  run does not mark the old row, so reviewers merge runs by contributor, sense and release and
  take the latest `server_time`.
- **Markers last.** The files are written first and the markers only after both succeed. A day
  with an object that cannot be read is not exported or marked, and the run exits with an error.
- **Deletion needs `--delete`.** Only days whose marker is at least 90 days old (its S3
  modification time) are affected; the run prints every key first, deletes that day's review
  objects and then the marker. A day without a marker is never deleted, and a marker older than
  its own day is refused.

The tests use an in-memory bucket and need no AWS (`npm run reviews:test`).
