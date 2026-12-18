export type ChoiceSide = 'left' | 'right';

export interface TieRecord {
  readonly stepId: number;
  readonly leftIndex: number;
  readonly rightIndex: number;
  readonly pickedSide: ChoiceSide;
}

export interface CloseCallRecord {
  readonly stepId: number;
  readonly winnerIndex: number;
  readonly loserIndex: number;
}

export interface MergeRankSnapshot {
  readonly runs: ReadonlyArray<ReadonlyArray<number>>;
  readonly left: ReadonlyArray<number> | null;
  readonly right: ReadonlyArray<number> | null;
  readonly merged: ReadonlyArray<number>;
  readonly lIdx: number;
  readonly rIdx: number;
  readonly stepId: number;
  readonly comparisons: number;
  readonly ties: ReadonlyArray<TieRecord>;
  readonly closeCalls: ReadonlyArray<CloseCallRecord>;
}

export interface MergeRankState extends MergeRankSnapshot {
  readonly items: ReadonlyArray<string>;
  readonly title: string;
  readonly maxComparisons: number;
  readonly history: ReadonlyArray<MergeRankSnapshot>;
}

export interface SanitizeResult {
  readonly items: string[];
  readonly duplicatesRemoved: number;
  readonly valid: boolean;
  readonly error: string | null;
}

export interface CurrentMatchup {
  readonly stepId: number;
  readonly leftIndex: number;
  readonly rightIndex: number;
  readonly leftText: string;
  readonly rightText: string;
}

export interface SavingsStats {
  readonly itemCount: number;
  readonly comparisons: number;
  readonly maxComparisons: number;
  readonly bruteForce: number;
  readonly saved: number;
}

export const MIN_ITEMS = 3;
export const MAX_ITEMS = 16;
export const MAX_ITEM_LENGTH = 120;
export const MAX_TITLE_LENGTH = 80;

// Strip ASCII control characters (C0 + DEL + C1) without altering valid Unicode/emojis.
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F]/g;
const LIST_PREFIX_RE = /^(?:[-*•]\s+|\d+[.)]\s+)/;

export function sanitizeTitle(rawTitle: string): string {
  return rawTitle.replace(CONTROL_CHARS_RE, ' ').trim().slice(0, MAX_TITLE_LENGTH);
}

export function sanitizeItems(rawInput: string | ReadonlyArray<string>): SanitizeResult {
  const lines = typeof rawInput === 'string' ? rawInput.split(/\r?\n/) : Array.from(rawInput);
  const seen = new Set<string>();
  const items: string[] = [];
  let duplicatesRemoved = 0;

  for (const rawLine of lines) {
    const cleaned = rawLine
      .replace(CONTROL_CHARS_RE, '')
      .trim()
      .replace(LIST_PREFIX_RE, '')
      .trim()
      .slice(0, MAX_ITEM_LENGTH)
      .trim();

    if (!cleaned) continue;

    const key = cleaned.toLowerCase();
    if (seen.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }

    seen.add(key);
    items.push(cleaned);
  }

  if (items.length < MIN_ITEMS) {
    return {
      items,
      duplicatesRemoved,
      valid: false,
      error: `Enter at least ${MIN_ITEMS} unique items to rank (currently ${items.length}).`,
    };
  }

  if (items.length > MAX_ITEMS) {
    return {
      items,
      duplicatesRemoved,
      valid: false,
      error: `Keep lists to ${MAX_ITEMS} items or fewer (currently ${items.length}).`,
    };
  }

  return {
    items,
    duplicatesRemoved,
    valid: true,
    error: null,
  };
}

/**
 * Simulates the exact FIFO run-queue merge schedule used by the comparator so
 * `comparisons <= computeMaxComparisons(n)` always holds as a strict invariant.
 */
export function computeMaxComparisons(n: number): number {
  if (n <= 1) return 0;
  const runLengths: number[] = Array.from({ length: n }, () => 1);
  let worstCaseTotal = 0;

  while (runLengths.length > 1) {
    const lenA = runLengths.shift()!;
    const lenB = runLengths.shift()!;
    worstCaseTotal += lenA + lenB - 1;
    runLengths.push(lenA + lenB);
  }

  return worstCaseTotal;
}

export function computeSavings(itemCount: number, comparisons: number, maxComparisons: number): SavingsStats {
  const bruteForce = (itemCount * (itemCount - 1)) / 2;
  const saved = Math.max(0, bruteForce - comparisons);
  return {
    itemCount,
    comparisons,
    maxComparisons,
    bruteForce,
    saved,
  };
}

function takeNextPair(runs: ReadonlyArray<ReadonlyArray<number>>): {
  remainingRuns: ReadonlyArray<ReadonlyArray<number>>;
  left: ReadonlyArray<number> | null;
  right: ReadonlyArray<number> | null;
} {
  if (runs.length <= 1) {
    return {
      remainingRuns: runs.map((r) => [...r]),
      left: null,
      right: null,
    };
  }
  const [first, second, ...rest] = runs;
  return {
    remainingRuns: rest.map((r) => [...r]),
    left: [...(first ?? [])],
    right: [...(second ?? [])],
  };
}

function toSnapshot(state: MergeRankSnapshot): MergeRankSnapshot {
  return {
    runs: state.runs.map((r) => [...r]),
    left: state.left ? [...state.left] : null,
    right: state.right ? [...state.right] : null,
    merged: [...state.merged],
    lIdx: state.lIdx,
    rIdx: state.rIdx,
    stepId: state.stepId,
    comparisons: state.comparisons,
    ties: state.ties.map((t) => ({ ...t })),
    closeCalls: state.closeCalls.map((c) => ({ ...c })),
  };
}

export function createMergeRankState(rawInput: string | ReadonlyArray<string>, rawTitle = ''): MergeRankState {
  const sanitized = sanitizeItems(rawInput);
  if (!sanitized.valid) {
    throw new Error(sanitized.error ?? 'Invalid item list.');
  }

  const initialRuns = sanitized.items.map((_, index) => [index]);
  const { remainingRuns, left, right } = takeNextPair(initialRuns);

  return {
    items: [...sanitized.items],
    title: sanitizeTitle(rawTitle),
    runs: remainingRuns,
    left,
    right,
    merged: [],
    lIdx: 0,
    rIdx: 0,
    stepId: 0,
    comparisons: 0,
    maxComparisons: computeMaxComparisons(sanitized.items.length),
    ties: [],
    closeCalls: [],
    history: [],
  };
}

export function isComplete(state: MergeRankState): boolean {
  return state.left === null && state.right === null && state.runs.length === 1;
}

export function getCurrentMatchup(state: MergeRankState): CurrentMatchup | null {
  if (state.left === null || state.right === null) return null;
  const leftIndex = state.left[state.lIdx];
  const rightIndex = state.right[state.rIdx];
  if (leftIndex === undefined || rightIndex === undefined) return null;

  const leftText = state.items[leftIndex];
  const rightText = state.items[rightIndex];
  if (leftText === undefined || rightText === undefined) return null;

  return {
    stepId: state.stepId,
    leftIndex,
    rightIndex,
    leftText,
    rightText,
  };
}

export function getRankedIndices(state: MergeRankState): number[] {
  if (!isComplete(state)) return [];
  const finalRun = state.runs[0];
  return finalRun ? [...finalRun] : [];
}

export function getRankedItems(state: MergeRankState): string[] {
  return getRankedIndices(state)
    .map((idx) => state.items[idx])
    .filter((item): item is string => item !== undefined);
}

function advanceMerge(
  state: MergeRankState,
  side: ChoiceSide,
  isCloseCall: boolean,
  tieRecord: TieRecord | null
): MergeRankState {
  if (state.left === null || state.right === null) return state;

  const leftItem = state.left[state.lIdx];
  const rightItem = state.right[state.rIdx];
  if (leftItem === undefined || rightItem === undefined) return state;

  const snapshot = toSnapshot(state);
  const winnerIndex = side === 'left' ? leftItem : rightItem;
  const loserIndex = side === 'left' ? rightItem : leftItem;

  const nextMerged = [...state.merged, winnerIndex];
  let nextLIdx = side === 'left' ? state.lIdx + 1 : state.lIdx;
  let nextRIdx = side === 'right' ? state.rIdx + 1 : state.rIdx;

  const nextTies = tieRecord ? [...state.ties, tieRecord] : state.ties.map((t) => ({ ...t }));
  const nextCloseCalls = isCloseCall
    ? [...state.closeCalls, { stepId: state.stepId, winnerIndex, loserIndex }]
    : state.closeCalls.map((c) => ({ ...c }));

  let nextRuns = state.runs.map((r) => [...r]);
  let nextLeft: ReadonlyArray<number> | null = [...state.left];
  let nextRight: ReadonlyArray<number> | null = [...state.right];

  // When one side is exhausted, drain the remaining tail without extra comparisons.
  if (nextLIdx >= state.left.length || nextRIdx >= state.right.length) {
    if (nextLIdx < state.left.length) {
      nextMerged.push(...state.left.slice(nextLIdx));
    }
    if (nextRIdx < state.right.length) {
      nextMerged.push(...state.right.slice(nextRIdx));
    }

    nextRuns.push(nextMerged);
    const nextPair = takeNextPair(nextRuns);
    nextRuns = nextPair.remainingRuns.map((r) => [...r]);
    nextLeft = nextPair.left;
    nextRight = nextPair.right;
    nextLIdx = 0;
    nextRIdx = 0;

    return {
      items: [...state.items],
      title: state.title,
      runs: nextRuns,
      left: nextLeft,
      right: nextRight,
      merged: [],
      lIdx: nextLIdx,
      rIdx: nextRIdx,
      stepId: state.stepId + 1,
      comparisons: state.comparisons + 1,
      maxComparisons: state.maxComparisons,
      ties: nextTies,
      closeCalls: nextCloseCalls,
      history: [...state.history, snapshot],
    };
  }

  return {
    items: [...state.items],
    title: state.title,
    runs: nextRuns,
    left: nextLeft,
    right: nextRight,
    merged: nextMerged,
    lIdx: nextLIdx,
    rIdx: nextRIdx,
    stepId: state.stepId + 1,
    comparisons: state.comparisons + 1,
    maxComparisons: state.maxComparisons,
    ties: nextTies,
    closeCalls: nextCloseCalls,
    history: [...state.history, snapshot],
  };
}

export function choose(
  state: MergeRankState,
  side: ChoiceSide,
  expectedStepId: number,
  isCloseCall = false
): MergeRankState {
  if (isComplete(state) || expectedStepId !== state.stepId) {
    return state;
  }
  return advanceMerge(state, side, isCloseCall, null);
}

export function cantDecide(
  state: MergeRankState,
  expectedStepId: number,
  isCloseCall = false
): MergeRankState {
  if (isComplete(state) || expectedStepId !== state.stepId) {
    return state;
  }
  const matchup = getCurrentMatchup(state);
  if (!matchup) return state;

  // Alternate tie-break parity across ties to avoid positional bias.
  const pickedSide: ChoiceSide = state.ties.length % 2 === 0 ? 'left' : 'right';
  const tieRecord: TieRecord = {
    stepId: state.stepId,
    leftIndex: matchup.leftIndex,
    rightIndex: matchup.rightIndex,
    pickedSide,
  };

  return advanceMerge(state, pickedSide, isCloseCall, tieRecord);
}

export function undo(state: MergeRankState): MergeRankState {
  if (state.history.length === 0) return state;
  const previous = state.history[state.history.length - 1];
  if (!previous) return state;

  return {
    items: [...state.items],
    title: state.title,
    runs: previous.runs.map((r) => [...r]),
    left: previous.left ? [...previous.left] : null,
    right: previous.right ? [...previous.right] : null,
    merged: [...previous.merged],
    lIdx: previous.lIdx,
    rIdx: previous.rIdx,
    stepId: previous.stepId,
    comparisons: previous.comparisons,
    maxComparisons: state.maxComparisons,
    ties: previous.ties.map((t) => ({ ...t })),
    closeCalls: previous.closeCalls.map((c) => ({ ...c })),
    history: state.history.slice(0, -1),
  };
}
