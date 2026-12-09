import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_TEXT_CAP,
  choiceKey,
  contributorKey,
  createStore,
  isUuidV4,
  parseReviews,
  pruneTexts,
  reviewsKey,
  type StorageLike,
} from './store';

const memoryStorage = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
};
let counter = 0;
const uuid = () =>
  `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

const make = (
  storage: StorageLike | null = memoryStorage(),
  textCap?: number,
) => {
  let time = 1000;
  return createStore({ storage, uuid, now: () => ++time, textCap });
};

describe('the review choice and the contributor code', () => {
  it('starts as not asked, with no code', () => {
    const s = make();
    expect(s.choice()).toBeNull();
    expect(s.contributor()).toBeNull();
    expect(s.hasData()).toBe(false);
  });

  it('makes the code only when the reader says yes', () => {
    const storage = memoryStorage();
    const s = make(storage);
    s.setChoice('off');
    expect(storage.data.has(contributorKey)).toBe(false);
    s.setChoice('on');
    const code = s.contributor();
    expect(code && isUuidV4(code)).toBe(true);
  });

  it('keeps the same code when turned off and on again', () => {
    const s = make();
    s.setChoice('on');
    const code = s.contributor();
    s.setChoice('off');
    expect(s.contributor()).toBe(code);
    s.setChoice('on');
    expect(s.contributor()).toBe(code);
  });

  it('makes crypto.randomUUID codes that are version 4 by default', () => {
    const s = createStore({ storage: memoryStorage() });
    s.setChoice('on');
    expect(isUuidV4(s.contributor() ?? '')).toBe(true);
  });

  it('ignores a damaged choice or code', () => {
    const storage = memoryStorage();
    storage.setItem(choiceKey, 'maybe');
    storage.setItem(contributorKey, 'not-a-uuid');
    const s = make(storage);
    expect(s.choice()).toBeNull();
    expect(s.contributor()).toBeNull();
  });

  it('Reset forgets only the choice', () => {
    const s = make();
    s.setChoice('on');
    s.rate('626164-0', 'good');
    const code = s.contributor();
    expect(s.hasChoice()).toBe(true);
    s.clearChoice();
    expect(s.choice()).toBeNull();
    expect(s.hasChoice()).toBe(false);
    expect(s.contributor()).toBe(code);
    expect(s.reviewOf('626164-0')?.verdict).toBe('good');
  });

  it('Clear removes everything, and the next yes makes a new code', () => {
    const storage = memoryStorage();
    const s = make(storage);
    s.setChoice('on');
    s.rate('626164-0', 'fix', 'ကောင်းသော');
    const old = s.contributor();
    s.clearAll();
    expect(storage.data.size).toBe(0);
    expect(s.hasData()).toBe(false);
    s.setChoice('on');
    expect(s.contributor()).not.toBe(old);
    expect(s.reviews()).toEqual({});
  });
});

describe('the reader’s reviews', () => {
  it('keeps the latest review of a sense', () => {
    const s = make();
    s.rate('626164-0', 'good');
    s.rate('626164-0', 'fix', 'ဆိုးသည်');
    expect(s.reviewOf('626164-0')).toMatchObject({
      verdict: 'fix',
      text: 'ဆိုးသည်',
    });
    expect(s.reviewOf('nope')).toBeNull();
  });

  it('keeps the text of the latest X senses and every verdict', () => {
    const s = make(memoryStorage(), 2);
    s.rate('a-0', 'fix', 'တစ်');
    s.rate('b-0', 'fix', 'နှစ်');
    s.rate('c-0', 'good');
    s.rate('d-0', 'fix', 'သုံး');
    const reviews = s.reviews();
    expect(Object.keys(reviews).sort()).toEqual(['a-0', 'b-0', 'c-0', 'd-0']);
    expect(reviews['a-0']).toEqual({ verdict: 'fix', at: expect.any(Number) });
    expect(reviews['b-0']?.text).toBe('နှစ်');
    expect(reviews['d-0']?.text).toBe('သုံး');
    expect(DEFAULT_TEXT_CAP).toBe(200);
  });

  it('prunes oldest text first, by the time of the review', () => {
    const pruned = pruneTexts(
      {
        old: { verdict: 'fix', at: 1, text: 'x' },
        new: { verdict: 'fix', at: 3, text: 'y' },
        mid: { verdict: 'fix', at: 2, text: 'z' },
      },
      2,
    );
    expect(pruned.old).toEqual({ verdict: 'fix', at: 1 });
    expect(pruned.new?.text).toBe('y');
    expect(pruned.mid?.text).toBe('z');
  });

  it('reads damaged data as no reviews', () => {
    expect(parseReviews('{oops')).toEqual({});
    expect(parseReviews('{"a":{"verdict":"great","at":1}}')).toEqual({});
    expect(parseReviews(null)).toEqual({});
  });
});

describe('storage that is blocked', () => {
  it('works for the page view', () => {
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const s = make(blocked);
    expect(s.setChoice('on')).toBe(false);
    expect(s.choice()).toBe('on');
    expect(s.rate('a-0', 'good')).toBe(false);
    expect(s.reviewOf('a-0')?.verdict).toBe('good');
    expect(s.clearAll()).toBe(false);
    expect(s.choice()).toBeNull();
  });

  it('works with no storage at all', () => {
    const s = make(null);
    s.setChoice('off');
    expect(s.choice()).toBe('off');
  });
});

describe('listeners', () => {
  it('hear every change, and the revision moves', () => {
    const s = make();
    const listener = vi.fn();
    const stop = s.subscribe(listener);
    const before = s.revision();
    s.setChoice('on');
    s.rate('a-0', 'good');
    s.clearChoice();
    expect(listener).toHaveBeenCalled();
    expect(s.revision()).toBeGreaterThan(before);
    stop();
    const calls = listener.mock.calls.length;
    s.clearAll();
    expect(listener).toHaveBeenCalledTimes(calls);
  });
});

it('uses the documented storage keys', () => {
  expect(choiceKey).toBe('winmetta.english-myanmar-dictionary.review-choice');
  expect(contributorKey).toBe(
    'winmetta.english-myanmar-dictionary.contributor',
  );
  expect(reviewsKey).toBe('winmetta.english-myanmar-dictionary.reviews');
});
