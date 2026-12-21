---
name: add-library-book
description: 'Add a PDF book to the Dhamma Library in winmetta-platform: check the file name, choose the numbered folder, upload to the library bucket (maintainer approval), regenerate the manifest, add overrides and page counts, and update book search. Use when asked to add, upload, publish or rename a book or PDF in the Dhamma Library, to put a downloaded PDF into a library folder, or to compare the library with another collection, even if the user only names the file.'
---

# Add a book to the Dhamma Library

The S3 bucket is the source of truth for library files, and a generator writes the committed manifest from it. Read `AGENTS.md` ("Library index") and `docs/tech-architecture.md` §3 ("Library content pipeline") first; this skill is the order of work and the mistakes to avoid, not a second copy of those rules.

## Rules that are easy to break

- **The S3 key is permanent.** The key is the public URL and the source of the book id. Never rename or move an object to fix a title: fix titles in `apps/web/src/library/overrides.json` instead. Settle the file name and folder before the upload.
- **Uploading is a production cloud write.** It needs the maintainer's explicit yes in this conversation, for these exact files and folders. Do not infer it from "add the book". Before any AWS write, confirm the signed-in account is the `winmetta` one. Sign-in, profile names and every AWS command live only in the private operations repo (`winmetta/winmetta-platform-private`, `docs/runbook.md`). Never write the account ID, profile setup or AWS commands in this public repo, a PR or an issue. That runbook has no upload section yet, so if the steps are missing, ask the maintainer rather than inventing them.
- **Never edit `manifest.json` or `zawgyi-review.json` by hand.** The generator writes them.
- **Check permission to redistribute** before uploading a book from another site. If the source's terms are unknown, say so and let the maintainer decide.

## Steps

1. **Get the file and its source.** Note where it came from. Check it is a real PDF (`file`, `pdfinfo` for pages) and not a duplicate of a book already in the library: search `apps/web/src/library/manifest.json` by title, and compare sizes and page counts, because scans of the same book differ in bytes.
2. **Choose the folder.** Read `apps/web/src/library/folders.json` (ids `f001`…, numbered paths) and pick the existing folder that fits. Every folder in the key's path becomes a tag with its number prefix removed. A new folder needs a stable id in `folders.json` and the maintainer's agreement; never change or reuse an id.
3. **Choose the file name.** It must be Burmese Unicode in NFC, with no zero-width characters, no Zawgyi, and no characters that do not round-trip through URL encoding. Follow the pattern of the neighbours in the target folder, for example `Title (author or publisher).pdf`. The trailing parenthetical becomes the `titleNote`. Run any Burmese wording you wrote through the `burmese-pali-orthography` skill and then the `gemini-language-review` skill, and check each finding yourself; never change the teachers' or publisher's wording, or Pāḷi terms, on a reviewer's word. Say in your report which names are your wording and whether the review ran.
4. **Ask for approval and upload.** Show the maintainer a table of file, size, target key and source, and wait for a yes. Then upload with the runbook's steps, to the target key, with versioning left on. Replacing an existing key also needs a CDN cache purge for that path; a new key does not. Check afterwards that the file opens from the public CDN base (`PUBLIC_LIBRARY_CDN_BASE`) and that its size matches.
5. **Regenerate the manifest** from the repo root with a read-only profile: `npm run library:manifest`. Read the diff. It should add only your books (plus any intended changes) and nothing else. Review every new entry in `zawgyi-review.json`.
6. **Add overrides and page counts.**
   - **Titles, authors, languages, extra tags, hide:** `overrides.json`, keyed by the S3 key. Add one only where the generated title or tags are wrong.
   - **Page counts:** `npm run library:pages -- <counts.json>`, where the file is a JSON array of `{ id, sizeBytes, pages }` using the manifest id. A count is used only when the size matches.
7. **Run the checks** from the repo root: `npm run format`, then `npm run lint`, `npm run typecheck` and `npm test`. The golden queries in `apps/web/src/lib/library-search.test.ts` run against the committed manifest. If one fails because a title changed, point the test at a title that still exists; never loosen an assertion.
8. **Open the PR** following the `github-pr-workflow` skill. Merging to `main` deploys the site. The description lists the new books (title, key, size, source), the folder choice, any overrides, and what was not reviewed. Never put secrets or the account ID in it.
9. **Book search.** A new PDF is listed on the site as soon as the manifest is deployed, but "Search inside PDFs" finds it only after a new index release covers it (`docs/book-search.md`). Tell the maintainer that. Do not build, publish or serve an index unless asked.

## Checking a collection against the library

To find missing or extra books against another collection, compare by what the book is, not by file name or byte size: sizes differ between scans, and library names differ in spelling.

1. **Match by identity.** Pair each source file with a library record by title, volume number and series (for example Pāḷi text, translation or Q&A). Write the pairs in a table in a scratch script or file, because this is a judgement, not an automatic match. Library names may be Zawgyi-converted or spelled differently, so read the manifest title and the folder, not just the file name.
2. **Use size and page count only as hints.** A different byte size says nothing about identity. A page count far from the source's, or from the printed pages the book should have, flags a pair for a closer look; a normal gap is front matter.
3. **Compare the text of a few sample pages.** For each pair, take three to five pages spread through the book (the first body page, the middle, one near the end) at the same printed page number in both files. Do not assume equal PDF page numbers, because front matter shifts them. Extract the text with `pdftotext -f <n> -l <n> <file> -` and compare the two. Normalize both sides first (NFC, zero-width characters removed, whitespace collapsed). Same text on every sample means the same edition; a different text or page layout means a different edition or reflow. If a PDF has no text layer (a scan), `pdftotext` prints nothing: use OCR on those pages (`apps/book-search` has the OCR path) or open the pages as images and compare the printed page number and the first lines by eye, and say that you did. If a text layer is Zawgyi or a legacy font, say so, and don't compare it with Unicode text as if it matched. Keep a record of which pages you compared.
4. **List both sides, and say what was not checked.** Report source files with no library match, library files with no source match, and pairs whose samples differ. Say which pairs you compared by text and which only by title and page count. Adding the missing books follows the steps above, and the upload still needs a yes.

## Report

Give the file name and key, the folder, the page count, which Burmese names are your wording (and whether Gemini review ran), what was verified (opens from the CDN, checks pass) and what was not (permission to redistribute, search index).
