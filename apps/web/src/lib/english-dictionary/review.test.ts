import { describe, expect, it } from 'vitest';
import {
  MAX_BODY_BYTES,
  MAX_TEXT_CHARS,
  ReviewInvalid,
  bodySize,
  buildReview,
  canonicalBody,
  draftProblem,
  requestBody,
  textProblem,
  type ReviewDraft,
} from './review';

const draft: ReviewDraft = {
  id: '11111111-1111-4111-8111-111111111111',
  contributor: '22222222-2222-4222-8222-222222222222',
  dict: 'v0.1.0',
  sense: '626164-0',
  headword: 'bad',
  shown: 'ဆိုးသော',
  verdict: 'good',
};

describe('textProblem', () => {
  it('needs Myanmar text for a fix', () => {
    expect(textProblem('fix', undefined, 'ဆိုးသော')).toBe('text-required');
    expect(textProblem('fix', '   ', 'ဆိုးသော')).toBe('text-required');
    expect(textProblem('fix', 'ညံ့သော', 'ဆိုးသော')).toBeNull();
    expect(textProblem('fix', 'ညံ့သော၊ ဆိုးဝါးသော။', 'ဆိုးသော')).toBeNull();
  });
  it('refuses text that is not Myanmar Unicode', () => {
    expect(textProblem('fix', 'bad', 'ဆိုးသော')).toBe('text-not-myanmar');
    expect(textProblem('fix', 'ဆိုး bad', 'x')).toBe('text-not-myanmar');
    expect(textProblem('fix', '။ ၊', 'x')).toBe('text-not-myanmar');
    // Zawgyi-looking Latin codes and zero-width tricks are not Myanmar Unicode letters either.
    expect(textProblem('fix', '​', 'x')).toBe('text-not-myanmar');
  });
  it('refuses text over 300 characters', () => {
    expect(textProblem('fix', 'က'.repeat(MAX_TEXT_CHARS), 'x')).toBeNull();
    expect(textProblem('fix', 'က'.repeat(MAX_TEXT_CHARS + 1), 'x')).toBe(
      'text-too-long',
    );
  });
  it('refuses a fix that equals the shown translation', () => {
    expect(textProblem('fix', ' ဆိုးသော ', 'ဆိုးသော')).toBe('text-same');
  });
  it('allows no text for the other verdicts', () => {
    expect(textProblem('good', 'ဆိုး', 'x')).toBe('text-not-allowed');
    expect(textProblem('fix_unsure', 'ဆိုး', 'x')).toBe('text-not-allowed');
    expect(textProblem('good', undefined, 'x')).toBeNull();
    expect(textProblem('fix_unsure', undefined, 'x')).toBeNull();
  });
});

describe('buildReview', () => {
  it('builds the fields in a fixed order, without text for a good verdict', () => {
    const fields = buildReview(draft);
    expect(Object.keys(fields)).toEqual([
      'id',
      'contributor',
      'dict',
      'sense',
      'headword',
      'shown',
      'verdict',
    ]);
    expect(canonicalBody(fields)).toBe(
      '{"id":"11111111-1111-4111-8111-111111111111","contributor":"22222222-2222-4222-8222-222222222222","dict":"v0.1.0","sense":"626164-0","headword":"bad","shown":"ဆိုးသော","verdict":"good"}',
    );
  });
  it('adds trimmed text for a fix', () => {
    const fields = buildReview({ ...draft, verdict: 'fix', text: ' ညံ့သော ' });
    expect(fields.text).toBe('ညံ့သော');
    expect(Object.keys(fields).at(-1)).toBe('text');
  });
  it('drops anything else the caller passes', () => {
    const fields = buildReview({ ...draft, extra: 'x' } as ReviewDraft);
    expect(Object.keys(fields)).not.toContain('extra');
  });
  it('refuses a contributor code that is not a version 4 UUID', () => {
    expect(draftProblem({ ...draft, contributor: 'abc' })).toBe('contributor');
    expect(
      draftProblem({
        ...draft,
        contributor: '22222222-2222-1222-8222-222222222222',
      }),
    ).toBe('contributor');
  });
  it('refuses a verdict outside the list and long copies', () => {
    expect(
      draftProblem({ ...draft, verdict: 'great' as ReviewDraft['verdict'] }),
    ).toBe('verdict');
    expect(draftProblem({ ...draft, shown: 'က'.repeat(201) })).toBe('too-long');
    expect(draftProblem({ ...draft, headword: 'a'.repeat(201) })).toBe(
      'too-long',
    );
  });
  it('throws a ReviewInvalid for a bad draft', () => {
    expect(() => buildReview({ ...draft, verdict: 'fix' })).toThrow(
      ReviewInvalid,
    );
  });
});

describe('the request body', () => {
  it('holds the fields and the proof of work, under 8 KB', () => {
    const body = requestBody(buildReview(draft), { token: 't', nonce: 7 });
    expect(JSON.parse(body)).toMatchObject({
      id: draft.id,
      pow: { token: 't', nonce: 7 },
    });
    expect(bodySize(body)).toBeLessThan(MAX_BODY_BYTES);
  });
  it('counts bytes, not characters', () => {
    expect(bodySize('က')).toBe(3);
  });
});
