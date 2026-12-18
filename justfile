# Task runner for winmetta-platform (https://just.systems; installed by the org bootstrap).
# Run `just` with no arguments to list every recipe. Recipes wrap the npm scripts and
# scripts/ helpers described in README.md, CONTRIBUTING.md and AGENTS.md; they run from the
# repo root whatever directory you call them from.
#
# Deliberately NOT here: anything that changes live systems (`pulumi up`, `pulumi refresh`,
# deploys, rollbacks). Those follow the private operations runbook and need explicit approval.

set quiet

# Show this help (the default when you type `just`).
[private]
default:
    echo "winmetta-platform: common tasks"
    echo
    echo "Usage: just <recipe> [args]      Example: just new-post \"Title of the post\""
    echo "       just --show <recipe>      Show what a recipe runs"
    echo
    just --list --unsorted --list-heading '' --list-prefix '  '

# ---------------------------------------------------------------- Setup

# Install Node (via mise), pinned npm, locked dependencies and the Playwright browser. Safe to re-run.
[group('setup')]
setup:
    ./scripts/setup-local-dev.sh

# Install locked dependencies only (npm ci).
[group('setup')]
install:
    npm ci

# ---------------------------------------------------------------- Develop

# Start the web dev server at http://localhost:6001 with local stubs for feedback and Search inside PDFs (the newest built index). With a dictionary cache (just dictionary-build), the Pāḷi Dictionary does real lookups. Options: --no-feedback, --no-book-search, --no-dictionary, --force (replace a running server).
[group('develop')]
dev *args:
    npm run dev -- {{ args }}

# Start an agent-only web server in this worktree on 6008, with its review stub on 6010. Other stubs are disabled. Stop with `just dev-agent-stop`.
[group('develop')]
dev-agent:
    REVIEWS_STUB_PORT=6010 npm run dev -- --port 6008 --no-feedback --no-book-search --no-dictionary

# Stop the agent dev server started in this worktree; never run against another person's server.
[group('develop')]
dev-agent-stop:
    npm run dev:stop

# Build the local Pāḷi dictionary lookup cache that `just dev` serves (downloads the release shards, checks them; optional TAG, --force rebuilds). Nothing is uploaded.
[group('develop')]
dictionary-build *args:
    ./scripts/build-dictionary-cache.sh {{ args }}

# Stop the running dev server.
[group('develop')]
dev-stop:
    npm run dev:stop

# Build every workspace (Astro site included).
[group('develop')]
build:
    npm run build

# Serve the production build locally (run `just build` first).
[group('develop')]
preview:
    npm run preview --workspace @winmetta/web

# Stop this worktree's Astro preview server.
[group('develop')]
preview-stop:
    cd apps/web && npx astro preview stop

# Serve the newest built book-search index on 127.0.0.1:6006; pass --db <file> to choose another index. Stop with Ctrl-C or `just book-search-stop`.
[group('develop')]
book-search-serve *args:
    npm run book-search:serve -- {{ args }}

# Stop this checkout's standalone book-search server on port 6006.
[group('develop')]
book-search-stop:
    node scripts/stop-book-search.mjs

# ---------------------------------------------------------------- Quality

# Run lint, typecheck, unit tests and build: the core of what CI runs on every pull request (CI also validates posts and runs the feedback, Pulumi and Playwright checks).
[group('quality')]
check: lint typecheck test build

# ESLint and Prettier check.
[group('quality')]
lint:
    npm run lint

# Format the whole repo with Prettier.
[group('quality')]
format:
    npm run format

# Type-check every workspace (astro check, tsc).
[group('quality')]
typecheck:
    npm run typecheck

# Unit tests (Vitest) across workspaces.
[group('quality')]
test:
    npm test

# Playwright smoke tests (needs the browser from `just setup`, or `npx playwright install chromium`).
[group('quality')]
smoke:
    npm run test:smoke

# Lint shell scripts with shellcheck and shfmt (the same tools the pre-commit hook uses).
[group('quality')]
lint-sh:
    git ls-files -z '*.sh' | xargs -0 shellcheck -s bash -x
    git ls-files -z '*.sh' | xargs -0 shfmt -d

# Scan the working tree for secrets with gitleaks.
[group('quality')]
secrets:
    gitleaks dir --redact

# ---------------------------------------------------------------- Content

# Start a Dhamma post from its English title: just new-post "Meaning of Vidhi and Anuvāda"
[group('content')]
new-post +title:
    npm run posts:new -- {{ quote(title) }}

# Validate Dhamma post files and the tag registry (optionally only the given files).
[group('content')]
validate-posts *files:
    npm run posts:validate -- {{ files }}

# Regenerate the Dhamma Library manifest from S3 (read-only; needs AWS_PROFILE signed in, see the private runbook).
[group('content')]
library-manifest:
    npm run library:manifest

# Read a class PDF that has a Win Innwa text layer and write its lines as Unicode to .cache/typing-lessons-source/ (needs uv and the PDF in that folder; nothing is committed): just typing-extract .cache/typing-lessons-source/Burmese-Practice-2026-12-10.pdf
[group('content')]
typing-extract file:
    node scripts/typing-lessons/extract-pdf.mjs {{ file }}

# Rebuild apps/web/src/lib/myanmar-typing/words-data.ts (the Words lessons' word list) from the extracted Practice PDF and print what was kept and dropped; run `just typing-extract` first: just typing-words .cache/typing-lessons-source/Burmese-Practice-2026-12-10.extracted.json
[group('content')]
typing-words file:
    node scripts/typing-lessons/build-words.mjs {{ file }}
    npx prettier --write apps/web/src/lib/myanmar-typing/words-data.ts

# ---------------------------------------------------------------- Infrastructure (checks only)

# Test the whole feedback feature locally, no AWS: Lambda checks, then the browser tests with the flags on and off.
[group('feedback')]
feedback: feedback-lambda feedback-e2e

# Type-check, test and bundle the feedback Lambda (infra/feedback; synthetic requests, no credentials or email).
[group('feedback')]
feedback-lambda: feedback-typecheck feedback-test feedback-build

# Browser tests (Playwright) for the dialog, links and Sādhu: build with the flags on, then off. The AWS call is mocked. Always ends by rebuilding apps/web/dist with the flags off, even when a test fails.
[group('feedback')]
[script('bash')]
feedback-e2e:
    set -euo pipefail
    trap 'PUBLIC_FEEDBACK=false PUBLIC_FEEDBACK_POSTS_REVIEWED=false npm run build --workspace @winmetta/web' EXIT
    for flag in true false; do
        export PUBLIC_FEEDBACK="$flag" PUBLIC_FEEDBACK_POSTS_REVIEWED="$flag"
        npm run build --workspace @winmetta/web
        npm run test:smoke --workspace @winmetta/web -- feedback.spec.ts
    done

# Install the feedback Lambda's own dependencies when missing (setup only installs the root ones).
[private]
feedback-deps:
    [ -d infra/feedback/node_modules ] || npm ci --prefix infra/feedback

# Build the feedback Lambda bundle.
[group('feedback')]
feedback-build: feedback-deps
    npm run feedback:build

# Run the feedback Lambda tests.
[group('feedback')]
feedback-test: feedback-deps
    npm run feedback:test

# Type-check the feedback Lambda.
[group('feedback')]
feedback-typecheck: feedback-deps
    npm run feedback:typecheck

# Install the reviews Lambda's own dependencies when missing.
[private]
reviews-deps:
    [ -d infra/reviews/node_modules ] || npm ci --prefix infra/reviews

# Type-check, test and bundle the English–Myanmar Dictionary review Lambda (infra/reviews; synthetic requests, no AWS).
[group('reviews')]
reviews-lambda: reviews-deps
    npm run reviews:typecheck
    npm run reviews:test
    npm run reviews:build

# DRY RUN of the dictionary review export: `just reviews-export v0.1.0` lists which completed days would be exported and which objects the 90-day rule would delete, and changes nothing. Needs AWS credentials for the Win Metta account (it checks the account) and REVIEWS_BUCKET. The real run (--apply, --delete) writes to S3 and is not a recipe: see infra/reviews/README.md and the private runbook.
[group('reviews')]
reviews-export release: reviews-deps
    npm run reviews:export -- --release {{ release }}

# Type-check and test the Pulumi program and its Lambda functions (no AWS access, changes nothing). Builds the feedback bundle first: its tests need it.
[group('infra')]
pulumi-check: feedback-build
    [ -d infra/pulumi/node_modules ] || npm ci --prefix infra/pulumi
    npm --prefix infra/pulumi run typecheck
    npm --prefix infra/pulumi test

# ---------------------------------------------------------------- Housekeeping

# Remove build output and caches (dist, .astro, .turbo); keeps node_modules.
[confirm('Delete build output and caches?')]
[group('housekeeping')]
clean:
    rm -rf .turbo apps/web/dist apps/web/.astro infra/feedback/dist infra/reviews/dist
