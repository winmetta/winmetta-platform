# Pull request previews

Each pull request from a branch of this repository gets a temporary copy of the built site on
[Cloudflare Workers Previews](https://developers.cloudflare.com/workers/previews/) (open beta),
linked in a comment on the pull request. Closing the pull request deletes it. Production stays on
AWS ([infra/pulumi](../pulumi/README.md)).

The workflow is [`.github/workflows/preview.yml`](../../.github/workflows/preview.yml).

## What a preview shows

- Pages, posts, classes, the library lists, the mini apps and the Dāna page.
- Both dictionaries answer from their sample entries: the real data is on the production site,
  which other origins cannot read.
- Feedback, reviews and search inside PDFs are off: there is no `/api/*`.
- No analytics, and `noindex` on every page.

The link is public to anyone who has it. Pull requests from forks and from Dependabot get no
preview.

## Setup

Two repository secrets: `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, an account-owned
token with the **Workers Admin** permission only (creating the Worker needs Admin). Use a
Cloudflare account that holds nothing but previews, because the token can change and delete every
Worker in it. The Worker is created by the first preview.

## Try the hosting rules locally

No Cloudflare account is needed. From the repository root:

```bash
npm run build
```

```bash
npm ci --prefix infra/preview
```

```bash
rm -rf infra/preview/dist && cp -R apps/web/dist infra/preview/dist
```

```bash
cd infra/preview && npx wrangler dev --port 6008
```

Stop it with Ctrl-C. Port 6008 is also the agent web server's port, so run one of them at a time.
