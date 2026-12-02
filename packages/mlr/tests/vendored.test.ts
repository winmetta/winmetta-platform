import { describe, expect, it } from 'vitest';
import { checkVendored } from '../../../scripts/sync-mlr.mjs';

describe('vendored winmetta/mlr', () => {
  it('has not been edited by hand', () => {
    expect(checkVendored()).toEqual([]);
  });
});
