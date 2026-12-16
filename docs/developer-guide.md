# Developer Contribution Guide

How to set up, change and submit code for `winmetta-platform`. [CONTRIBUTING.md](../CONTRIBUTING.md) is the short version; this guide has the detail. Product scope lives in [prd.md](prd.md), architecture in [tech-architecture.md](tech-architecture.md) and phase checklists in [implementation-plan.md](implementation-plan.md). When this guide disagrees with those, they win.

## 1. Before you start

- This is a volunteer-run nonprofit teaching Theravāda Buddhism, and supports any Theravāda tradition. Treat teachings, teachers and Pāḷi/Burmese text with care: use correct titles (Sayadaw, Ven., U) and diacritics (Theravāda, Pāḷi, Tipiṭaka), and never paraphrase or "improve" doctrinal content.
- **This repo is public.** Git history is effectively permanent. Read [AGENTS.md](../AGENTS.md) §2 before your first commit.
- Check the current phase in the implementation plan. Don't build deferred features (analytics, backend or database, accounts, offline/PWA, `apps/desktop`, `apps/mobile`).

## 2. Setup

Start with the org-wide [developer setup](https://github.com/winmetta/.github#developer-setup) (workspace layout and required tools), which points to the [`bootstrap-dev-env`](https://github.com/winmetta/bootstrap-dev-env) repo for the shared tooling script.

**macOS:** this repo is one of several cloned side by side under the workspace root (usually `~/winmetta`), next to the org [`.github`](https://github.com/winmetta/.github) repo, which owns the shared setup. Install `git` and `gh` (`gh auth login`), then run, from the workspace root:

```bash
gh repo clone winmetta/.github
./.github/bootstrap-winmetta-dev.sh
```

That one script links the shared workspace files (`AGENTS.md`, `.editorconfig`, `.markdownlint.json`), clones this repo and the related ones (`agent-skills`, `bootstrap-dev-env`, and `winmetta-platform-private` if you have access), runs [`bootstrap-dev-env`](https://github.com/winmetta/bootstrap-dev-env) (mise and the CLI tools, shared git settings, the shell prompt and helpers, editors and the terminal profile), and then runs this repo's own `./scripts/setup-local-dev.sh`. That installs Node 26 with mise (pinned in `mise.toml`, which must match `.nvmrc`), the npm version pinned in `package.json`, locked dependencies and the Playwright Chromium browser, then installs the git hooks (`lefthook install`). It also checks that this repo's agent skills (`add-dhamma-post` and `bash-scripting`) are installed. If it asks you to finish the Command Line Tools installer, do that and rerun it. Open a new terminal afterwards so mise is active. The [`bootstrap-dev-env` README](https://github.com/winmetta/bootstrap-dev-env#readme) lists what it installs and how to learn the tools (`explain-tools`).

To set up only this repo once the machine is ready, run `./scripts/setup-local-dev.sh` from its root, or `./.github/bootstrap-winmetta-dev.sh --skip-tools` from the workspace root.

The scripts are safe to re-run. The root `AGENTS.md` (linked by `bootstrap-winmetta-dev.sh`) holds the organization-wide rules for people and AI agents; this repo's `AGENTS.md` and this guide override it.

**Other systems:** install Node 26 (see `mise.toml` and `.nvmrc`), install the npm version in the `packageManager` field of `package.json`, then run `npm ci`.

No Docker, database or env file is needed. Run `npm run dev` and open <http://localhost:6001>.

### Book search tools (optional)

Only book search ([book-search.md](book-search.md), implementation-plan.md §5C) needs these; the website does not. They are native tools, not npm packages. mise does not provide Tesseract, and offers Poppler only through its conda backend (checked 2026-11-20), so install both with Homebrew:

```bash
brew install tesseract poppler
```

Versions verified on 2026-11-20: Tesseract 5.5.4 (latest release on GitHub and in Homebrew) and Poppler 26.11.0 (Homebrew), which provides `pdfinfo`, `pdftotext` and `pdftoppm`. Check them with `tesseract --version` and `pdftotext -v`. On Debian or Ubuntu, install `tesseract-ocr` and `poppler-utils` with `apt` instead, and check the versions the same way.

**Pinned OCR models.** Book search does not use the models that come with the Homebrew package. It uses the Burmese (`mya`) and English (`eng`) models from [`tesseract-ocr/tessdata_best`](https://github.com/tesseract-ocr/tessdata_best) (Apache-2.0), pinned to one commit so OCR results are reproducible, in the gitignored work folder. From the repo root:

```bash
mkdir -p .cache/book-search/tessdata
curl -fL -o .cache/book-search/tessdata/mya.traineddata https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/e12c65a915945e4c28e237a9b52bc4a8f39a0cec/mya.traineddata
curl -fL -o .cache/book-search/tessdata/eng.traineddata https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/e12c65a915945e4c28e237a9b52bc4a8f39a0cec/eng.traineddata
```

Then check that each file is exactly the pinned one. `git hash-object` prints the Git blob id, which must match this table; delete the file and download it again if it does not:

```bash
git hash-object .cache/book-search/tessdata/mya.traineddata .cache/book-search/tessdata/eng.traineddata
```

| Model             | Size (bytes) | Git blob id at commit `e12c65a`            |
| ----------------- | ------------ | ------------------------------------------ |
| `mya.traineddata` | 14,971,060   | `4adbb96ab500fb339f988de33eb8bb5717e8e6a6` |
| `eng.traineddata` | 15,400,601   | `176dc3220de7db34d3b3aecbfa42043a6038348b` |

Finally, check that Tesseract finds both models:

```bash
tesseract --tessdata-dir .cache/book-search/tessdata --list-langs
```

It should list `eng` and `mya`. The models are never committed. To change the pin, pick a new `tessdata_best` commit, update the commit and both blob ids here and the commit in [book-search.md](book-search.md) §4, and rebuild the index: the `engine` field of every page record names the models that read it. `npm run book-search:setup` performs the same steps (it checks both tools, downloads what is missing and refuses a file whose hash does not match the table), so the manual commands are the reference rather than the usual way. The indexer commands are in [book-search.md](book-search.md) §3.

## 3. Repository layout

| Path                         | Purpose                                                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`                   | The only app: Astro static site with React islands.                                                                                                |
| `apps/web/src/i18n`          | Locale registry, keyed messages (`messages/en.json`, `messages/my.json`), route helpers, localized-content fallback.                               |
| `apps/web/src/lib`           | Zod schemas, schedule helper, library filter, site config.                                                                                         |
| `apps/book-search`           | Book search stage 1 (local only): PDF indexer, and later the SQLite builder, API server, client and CLI; see [book-search.md](book-search.md).     |
| `packages/search-text`       | Search normalization, Burmese syllable tokenizer and FTS token helpers shared by the website and book search; imported as `@winmetta/search-text`. |
| `apps/web/src/fixtures`      | Synthetic content used by the content collections in Phase 0.                                                                                      |
| `apps/web/tests`             | Playwright smoke tests.                                                                                                                            |
| `scripts/setup-local-dev.sh` | Repo setup: Node, npm, dependencies, Playwright browser.                                                                                           |
| `infra/pulumi/`              | Phase 2 and later (Pulumi, TypeScript); not present yet.                                                                                           |

Keep code in `apps/web` until a second consumer needs it. Only then extract a package under `packages/` (today only `search-text`).

## 4. Commands

| Command                                            | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                                      | Dev server on 127.0.0.1:6001, with local stand-ins for the feedback endpoint and the book-search API (on your newest built index, [book-search.md](book-search.md)). It sets up what they need: with no index yet it builds a small one from two public English books in seconds (needs Poppler; on a terminal with Homebrew it offers to install it, otherwise it says how and starts without book search), so the feedback dialog and Search inside PDFs work offline. `--no-feedback` and `--no-book-search` turn a feature off and skip its stub. The Dāna page is always linked in dev (`PUBLIC_DONATE=true`), since it needs no stand-in. Only one dev server can run per project; a second start prints the URL and PID of the running one. `--force` replaces it. `just dev` takes the same options. |
| `npm run dev:stop`                                 | Stop the running dev server (`just dev-stop`). Agents can use `just dev-agent` and `just dev-agent-stop` from their own worktree.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `just preview` / `just preview-stop`               | Start / stop the local Astro preview server.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `just book-search-serve` / `just book-search-stop` | Start / stop the standalone local book-search server on 6006.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `npm run lint`                                     | ESLint plus a Prettier check.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `npm run format`                                   | Format the repo with Prettier. Run it from the repo root: Prettier reads `.prettierignore` only from the current directory, so running it inside `apps/web` rewrites generated files such as the library manifest.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `npm run typecheck`                                | `astro check` (strict TypeScript).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `npm test`                                         | Vitest unit tests.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `npm run build`                                    | Static production build.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `npm run posts:new -- "English title"`             | Start a Dhamma post file dated today ([AGENTS.md](../AGENTS.md) §7).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `npm run posts:validate`                           | Check every Dhamma post and the tag registry (also a pre-commit hook and a CI step).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `npm run test:smoke`                               | Playwright tests against the built site (served on port 6009, so a running dev server on 6001 is never reused). Run `npm run build` first. The first time, run `npx playwright install chromium`. Set `BASE_URL` to run them against a deployed site instead; no local server is started.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

CI runs all of these on every pull request and does not deploy. Run lint, typecheck, test and build locally before pushing.

### AWS access

Most work needs no AWS access. It is needed only for `npm run library:manifest`, to inspect the account, and for infrastructure work. Access uses AWS IAM Identity Center (SSO) with short-lived credentials from a browser sign-in; never create or store long-lived access keys, and keep the account ID out of this public repository, its issues and PRs. How to get access and set up the AWS CLI is in the private companion repository `winmetta/winmetta-platform-private` (operations runbook, access section; access on request). The [runbook](runbook.md) pointer covers deploying, rolling back and changing the infrastructure.

## 5. Configuration

`.env.example` documents the variables. For local overrides copy it to `.env.local` at the repo root (ignored by git) and restart the dev server.

- `SITE_URL`: origin for canonical and alternate-language URLs. Defaults to `http://localhost:6001`.
- `PUBLIC_ALLOW_INDEXING`: only the public production build sets this to `true` (set in the `production` environment since 2026-10-23). Every other build sends `noindex`.
- `PUBLIC_LIBRARY_CDN_BASE`: public origin that serves library PDFs. Defaults to the existing bunny.net pull zone.

Never put secrets in `PUBLIC_*` variables, because they can appear in the generated site. Don't add `.env.staging` or `.env.production`; the deployed environment (`production`) uses GitHub environment variables and secrets.

## 6. Coding conventions

- TypeScript strict mode. No `any`; use `unknown` and type guards.
- Styling with Tailwind utilities and shadcn/Radix primitives. Prefer logical properties (`ps-*`, `ms-*`) so layouts survive text expansion.
- **Look and feel:** use the design tokens and component classes in `apps/web/src/styles/global.css` (palette from the Win Metta Brand Kit in Canva; derived colors are documented there with their contrast ratios). Interactive elements keep a 44 px target and a visible focus ring. Links are not underlined (see AGENTS.md §6 for the rule and why inline links are semibold brand color). Check new colors for contrast before adding them.
- Design for mobile and desktop. Interactive elements need touch targets (`min-h-11`) and keyboard access, with visible focus. UI components need accessible names; the ESLint a11y rules run on `.tsx`.
- No vanity metrics (streaks, leaderboards, badges) or engagement-optimized patterns. No analytics SDKs except the cookieless Umami tracker behind the `PUBLIC_ANALYTICS` build flag ([analytics.md](analytics.md)).
- Core content must work without login.
- Keep the diff focused. Match the surrounding code's naming and comment density.

The look and behaviour of the UI follow the [design guide](design-guide.md): what may look clickable, spacing, states, wording and checks. Read it before changing a page or component.

## 7. Internationalization

All user-facing text supports English (`en`) and Burmese (`my`).

- **Burmese terms:** the Sayadaws page and menu say "ဆရာတော်" (English "Sayadaws"), and "ဆရာတော်" is reserved for monks, so a lay teacher such as Daw Khin Hla Tin must never be listed there or under that term; give lay teachers their own page and label if they are added. Everyday English technical words (for example Zoom, Web Hosting) are kept beside or instead of rarely used Burmese terms when readers know the English better. "ကျောင်းတိုက်" means a monastery (it replaced "ဘုန်းကြီးကျောင်း" on 2026-11-25); never use plain "ကျောင်း" (it can mean a school).
- **Messages:** add each key to `en.json` and `my.json`, and use `t(locale, key)`. The build fails on missing, empty or extra keys. Don't hardcode strings, branch on `locale === 'en'`, or concatenate sentences.
- **Burmese text** must be Unicode (U+1000–U+109F), never Zawgyi (the library generator converts legacy Zawgyi filenames and lists them in `zawgyi-review.json`). Have a Burmese speaker review wording.
- **New locale:** add it to the registry in `i18n/locales.ts` and add its message file.
- **Routes:** add a page ID to `pagePaths` in `i18n/routes.ts` and build links with `route(locale, page)`. Never link to a page that isn't built.
- **Locale switch rule:** switching language changes only the locale segment of the URL. Path, query, filters and fragment must stay intact, computed from the URL when the link is activated. Any new stateful navigation (search, filters) must keep this true and needs a Playwright test.
- Interface locale, resource language and timezone are separate. A Burmese UI doesn't translate a linked English book or change the schedule zones.
- Content missing in a locale falls back to the source language with a visible language label. Never present a fallback as a translation (`localizedContent` handles this).

## 8. Content and data

- Schemas are in `src/lib/schemas.ts`. Every record has a stable kebab-case `id`, a `sourceLanguage`, `translations` that include the source language, a `sourceUrl` and a `verifiedAt` date.
- Organize classes by the real class name, with a `curriculum` code and `teacher` as a separate field (see [AGENTS.md](../AGENTS.md) §3). Add a new curriculum to that table before adding its content.
- **Schedules** store the source IANA timezone and a local weekday/time (ISO weekday, Monday=1 to Sunday=7). Compute occurrences with `occurrenceOn` and show Pacific (`America/Los_Angeles`) and Myanmar (`Asia/Yangon`) by default. Don't compute with the browser's local zone. Nonexistent daylight-saving times are rejected and repeated times resolve to the earlier instant.
- **Library files** come from a generated manifest of the S3 bucket, not hand-written records (see [tech-architecture.md](tech-architecture.md) §3). Fix a title, author, language or tags in the overrides file, never by renaming S3 objects, and never edit the manifest by hand. Every folder in a file's path is a tag with its number prefix removed, and has a stable id in `folders.json` that its static page URL uses; never change or reuse an id. Search normalization treats ဥ/ဉ and Burmese/ASCII digits as equal; change it only with the golden-query tests. Regenerate the manifest with `npm run library:manifest` (needs a read-only AWS profile; builds and CI never do), then review `zawgyi-review.json` and the manifest diff.
- **Classes, study groups, teachers and retreats** are committed JSON in `apps/web/src/content/` (`classes.json`, `teachers.json`, `retreats.json`, `channels.json`) plus `zoom-help.json` for the Zoom help page. Edit `classes.json` by hand (set `streamed` per class; archived classes carry no schedule or Zoom details). Teachers and retreats are first imported from winmetta.org, then reviewed: `node scripts/import-teachers.mjs` (bios and portraits into `src/assets/people/`, recorded in `src/assets/SOURCES.md`; it keeps the English drafts and `reviewed` flags) and `node scripts/import-retreats.mjs` (dates, format, venue and teacher are authored in the script's event list; it reads each page for timetable PDFs, per-day post links and class notes; a session's day comes from its title or its position in the page's list, never from the WordPress post date, with reviewed overrides in `sessionDayOverrides`). Both are read-only against winmetta.org. Retreat photos are deliberately not imported (they show lay participants). Never copy volunteer phone numbers or e-mail addresses, registration forms, roster spreadsheets, chat invites or flyers with contact details. Set a teacher's English `reviewed` to `true` only after a Burmese speaker has checked it.
- **Dhamma posts** are markdown files in `apps/web/src/content/posts/`, one per post with Burmese, English and Simplified Chinese sections, and tags from `post-tags.json` (a permanent slug for the URL, the English name as the main tag, Burmese and Chinese names as aliases). The dated file name is the permanent URL. Format and rules: [AGENTS.md](../AGENTS.md) §7.
- **Phase 0 fixtures** are synthetic and use reserved domains (`example.invalid`). Keep them separate from real published content, which arrives in Phase 1.

## 9. Secrets and personal data

- Never commit secrets: API keys, tokens, connection strings, OAuth secrets, cloud credentials.
- No real personal data, even in fixtures: no student or roster names, emails, phone numbers or private meeting details. Use synthetic placeholders.
- The only exception is the already-public weekly class Zoom links and passcodes, which may appear in schedule content. Retreat or one-off session credentials, meeting host keys and anything not already published stay out.
- Review `git diff --cached` before every commit. If something sensitive was staged, stop and ask a maintainer before pushing. Don't try to hide it with a follow-up commit.
- Pulumi (later): commit only non-secret `Pulumi.<stack>.yaml`; secrets use `pulumi config set --secret` (AWS KMS) or the environment.

## 10. Testing

- **Unit tests** (Vitest) sit beside the code as `*.test.ts`. Add them for helpers, especially schedule logic (daylight-saving and day-rollover cases) and library filtering (include Burmese text).
- **Smoke tests** (Playwright) cover routing, the language switcher, fonts and the React island on desktop and mobile viewports. Add a case when you change navigation or layout.
- The golden search tests in `library-search.test.ts` run against the real manifest. After regenerating it, a test can fail because a book it names was renamed or removed in S3 (for example `ဓမ္မပဒ`); update the test to a title that still exists, but never weaken an assertion to make it pass.
- A bug fix should come with a test that fails without it.

## 11. Git workflow

1. Branch from `main` (for example `feat/library-filter`). Don't push directly to `main`.
2. Make small commits using [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <description>`, with types `feat`, `fix`, `docs`, `refactor`, `chore` or `test`. Example: `fix(schedule): reject nonexistent DST times`.
3. Run lint, typecheck, test and build locally. The git hooks ([lefthook.yml](../lefthook.yml), installed by `./scripts/setup-local-dev.sh` or `lefthook install`) run eslint, prettier, shellcheck, shfmt, actionlint and a gitleaks secret scan on staged files, check the commit message format, and run typecheck and tests before `git push`. Fix what they report; skip them only with `--no-verify` when you must, and CI still checks.
4. Open a pull request describing the purpose, what you changed and how you checked it. Include screenshots for UI changes, in both locales.
5. CI must pass. Address review comments with follow-up commits.

Don't force-push shared branches or rewrite published history.

## 12. Pull request checklist

- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass; `npm run test:smoke` passes if you touched UI or routing.
- [ ] New UI text exists in both `en` and `my`; no hardcoded strings.
- [ ] Layout checked at 320px and desktop widths, and by keyboard.
- [ ] No secrets, real personal data or non-public meeting details in the diff.
- [ ] Docs and the implementation-plan checklist updated if behavior or scope changed.
- [ ] Teacher names, titles and Pāḷi diacritics are correct; no doctrinal text paraphrased.

## 13. Getting help

Questions, content proposals or access issues: <contact@winmetta.org>, or open a GitHub issue.
