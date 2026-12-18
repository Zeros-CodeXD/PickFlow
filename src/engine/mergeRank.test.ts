import { describe, expect, it } from 'vitest';
import {
  MAX_ITEM_LENGTH,
  cantDecide,
  choose,
  computeMaxComparisons,
  computeSavings,
  createMergeRankState,
  getCurrentMatchup,
  getRankedIndices,
  getRankedItems,
  isComplete,
  sanitizeItems,
  undo,
} from './mergeRank.ts';
import { MAX_HASH_LENGTH, decodeShareHash, encodeShareHash } from './shareCodec.ts';

function runDeterministicStrategy(
  n: number,
  strategy: 'alwaysLeft' | 'alwaysRight' | 'alternating' | 'ties'
) {
  const items = Array.from({ length: n }, (_, i) => `Option ${i + 1}`);
  let state = createMergeRankState(items, `List ${n}`);
  let guard = 0;

  while (!isComplete(state)) {
    guard += 1;
    expect(guard).toBeLessThan(200);
    const matchup = getCurrentMatchup(state);
    expect(matchup).not.toBeNull();

    if (strategy === 'ties') {
      state = cantDecide(state, state.stepId, guard % 3 === 0);
    } else if (strategy === 'alwaysLeft') {
      state = choose(state, 'left', state.stepId, false);
    } else if (strategy === 'alwaysRight') {
      state = choose(state, 'right', state.stepId, false);
    } else {
      state = choose(state, state.stepId % 2 === 0 ? 'left' : 'right', state.stepId, state.stepId % 4 === 0);
    }
  }

  return state;
}

describe('mergeRank engine', () => {
  it('completes with exact permutation, bounded comparisons, and non-negative savings for n=3,4,5,6,7,8,16', () => {
    const sizes = [3, 4, 5, 6, 7, 8, 16];
    const strategies = ['alwaysLeft', 'alwaysRight', 'alternating', 'ties'] as const;

    for (const n of sizes) {
      for (const strategy of strategies) {
        const finalState = runDeterministicStrategy(n, strategy);
        const indices = getRankedIndices(finalState);
        const rankedItems = getRankedItems(finalState);

        expect(indices).toHaveLength(n);
        expect(new Set(indices).size).toBe(n);
        expect(rankedItems).toHaveLength(n);
        expect(finalState.comparisons).toBeLessThanOrEqual(finalState.maxComparisons);
        expect(finalState.maxComparisons).toBe(computeMaxComparisons(n));

        const savings = computeSavings(n, finalState.comparisons, finalState.maxComparisons);
        expect(savings.saved).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('restores exact prior state on every step and from Results; re-completing produces identical order', () => {
    const items = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'];
    let state = createMergeRankState(items, 'Undo Test');
    const stepSnapshots = [];
    const chosenSides: Array<'left' | 'right'> = [];

    while (!isComplete(state)) {
      stepSnapshots.push(state);
      const side: 'left' | 'right' = state.stepId % 2 === 0 ? 'left' : 'right';
      chosenSides.push(side);
      state = choose(state, side, state.stepId, state.stepId === 2);
    }

    const originalOrder = getRankedItems(state);
    expect(isComplete(state)).toBe(true);

    // Undo from Results should reopen the final matchup cleanly
    let rewound = undo(state);
    expect(isComplete(rewound)).toBe(false);
    expect(rewound.stepId).toBe(stepSnapshots[stepSnapshots.length - 1]!.stepId);

    // Undo all the way back to step 0 verifying exact state equality at each step
    for (let i = stepSnapshots.length - 2; i >= 0; i--) {
      rewound = undo(rewound);
      const expected = stepSnapshots[i]!;
      expect(rewound.stepId).toBe(expected.stepId);
      expect(rewound.comparisons).toBe(expected.comparisons);
      expect(rewound.runs).toEqual(expected.runs);
      expect(rewound.left).toEqual(expected.left);
      expect(rewound.right).toEqual(expected.right);
      expect(rewound.merged).toEqual(expected.merged);
      expect(rewound.lIdx).toBe(expected.lIdx);
      expect(rewound.rIdx).toBe(expected.rIdx);
      expect(rewound.ties).toEqual(expected.ties);
      expect(rewound.closeCalls).toEqual(expected.closeCalls);
    }

    // Re-completing with the same choices produces the identical final ranking
    let replayed = rewound;
    for (let i = 0; i < chosenSides.length; i++) {
      replayed = choose(replayed, chosenSides[i]!, replayed.stepId, i === 2);
    }
    expect(isComplete(replayed)).toBe(true);
    expect(getRankedItems(replayed)).toEqual(originalOrder);
  });

  it('rejects stale stepId clicks without double-advancing or mutating state', () => {
    const state0 = createMergeRankState(['One', 'Two', 'Three', 'Four']);
    const state1 = choose(state0, 'left', state0.stepId, false);
    expect(state1.stepId).toBe(1);

    // Re-dispatching with stale stepId 0 must be ignored
    const afterStaleChoose = choose(state1, 'right', 0, true);
    expect(afterStaleChoose).toBe(state1);

    const afterStaleTie = cantDecide(state1, 0, true);
    expect(afterStaleTie).toBe(state1);

    // Future stepId is also ignored
    const afterFutureChoose = choose(state1, 'left', 99, false);
    expect(afterFutureChoose).toBe(state1);
  });

  it('sanitizes list prefixes, blanks, control chars, length caps, case-insensitive duplicates, and item bounds', () => {
    const tooLong = 'X'.repeat(150);
    const raw = [
      '  -   First Task  ',
      '',
      '   * first task',
      '2. Second\u0007 Task\u001B',
      `3) ${tooLong}`,
      '   ',
      'Fourth Item',
    ].join('\n');

    const res = sanitizeItems(raw);
    expect(res.valid).toBe(true);
    expect(res.duplicatesRemoved).toBe(1);
    expect(res.items).toHaveLength(4);
    expect(res.items[0]).toBe('First Task');
    expect(res.items[1]).toBe('Second Task');
    expect(res.items[2]).toHaveLength(MAX_ITEM_LENGTH);
    expect(res.items[3]).toBe('Fourth Item');

    const tooFew = sanitizeItems('One\nTwo');
    expect(tooFew.valid).toBe(false);
    expect(tooFew.error).toContain('3');

    const seventeen = Array.from({ length: 17 }, (_, i) => `Item ${i + 1}`).join('\n');
    const tooMany = sanitizeItems(seventeen);
    expect(tooMany.valid).toBe(false);
    expect(tooMany.error).toContain('16');
  });
});

describe('shareCodec', () => {
  it('round-trips emojis, accented non-ASCII text, and max-length strings cleanly', () => {
    const maxItemA = `🚀 ${'é'.repeat(MAX_ITEM_LENGTH - 3)}`;
    const maxItemB = `日本語テスト ${'🔥'.repeat(10)}`.slice(0, MAX_ITEM_LENGTH);
    const payload = {
      v: 1 as const,
      title: 'Priorités 2026 🎯 — Café & Ramen',
      items: [maxItemA, maxItemB, 'Crème brûlée 🍮', 'Zürich Sprint ⚡'],
      order: [2, 0, 3, 1],
      comparisons: 4,
      maxComparisons: computeMaxComparisons(4),
      ties: [1],
      closeCalls: [0, 3],
    };

    const hash = encodeShareHash(payload);
    expect(hash.startsWith('#data=')).toBe(true);
    expect(hash.length).toBeLessThanOrEqual(MAX_HASH_LENGTH);

    const decoded = decodeShareHash(hash);
    expect(decoded).toEqual(payload);
  });

  it('returns null without throwing for corrupted, invalid, or oversized hashes', () => {
    expect(decodeShareHash('')).toBeNull();
    expect(decodeShareHash('#data=')).toBeNull();
    expect(decodeShareHash('#data=!!!not_base64!!!')).toBeNull();
    expect(decodeShareHash('#other=abc')).toBeNull();

    // Valid base64url JSON but invalid schema (only 2 items)
    const badSchema = encodeShareHash({
      v: 1,
      title: 'Bad',
      items: ['A', 'B'] as unknown as string[],
      order: [0, 1],
      comparisons: 1,
      maxComparisons: 1,
      ties: [],
      closeCalls: [],
    });
    expect(decodeShareHash(badSchema)).toBeNull();

    // Oversized > 8 KB hash
    const oversized = `#data=${'A'.repeat(MAX_HASH_LENGTH + 1)}`;
    expect(decodeShareHash(oversized)).toBeNull();
  });
});
