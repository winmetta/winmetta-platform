<!--
This repo squash-merges: the PR title becomes the commit subject and this description becomes the commit body.
Title format: Conventional Commits, e.g. `feat(classes): add the weekly schedule`.
Never include secrets, personal data or private links (this repository is public).
-->

## Summary

<!-- What does this PR do and why, in two or three sentences? -->

## What changed

<!-- Group by area. Describe behaviour, not the list of commits. -->

-

## Testing

<!-- What you ran or checked, with results. -->

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build` and `npm run test:smoke`

## Not included / follow-ups

<!-- Known gaps, reviews still needed (for example a skipped Gemini language review), later phases. -->

## Checklist

- [ ] Title follows Conventional Commits and the description matches the final state of the PR
- [ ] Docs and `AGENTS.md` updated where behaviour or conventions changed
- [ ] New Burmese text is Unicode and was reviewed with `gemini-language-review` (or the PR says why not)
- [ ] No secrets, personal data or contact details in the diff
