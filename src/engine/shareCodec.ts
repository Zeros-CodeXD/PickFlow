import {
  MAX_ITEMS,
  MAX_ITEM_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_ITEMS,
  computeMaxComparisons,
  sanitizeTitle,
  type ChoiceSide,
  type CloseCallRecord,
  type MergeRankSnapshot,
  type MergeRankState,
  type TieRecord,
} from './mergeRank.ts';

export const STORAGE_KEY = 'pickflow:v1';
export const MAX_HASH_LENGTH = 8192;

export interface SharedRankingPayload {
  readonly v: 1;
  readonly title: string;
  readonly items: string[];
  readonly order: number[];
  readonly comparisons: number;
  readonly maxComparisons: number;
  readonly ties: number[];
  readonly closeCalls: number[];
}

export interface PersistedDraft {
  readonly v: 1;
  readonly muted: boolean;
  readonly draftText: string;
  readonly draftTitle: string;
  readonly activeState: MergeRankState | null;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    if (byte !== undefined) {
      binary += String.fromCharCode(byte);
    }
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeShareHash(payload: SharedRankingPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return `#data=${bytesToBase64Url(bytes)}`;
}

function isValidIntegerArray(value: unknown, min: number, max: number): value is number[] {
  if (!Array.isArray(value)) return false;
  for (const item of value) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < min || item > max) {
      return false;
    }
  }
  return true;
}

export function decodeShareHash(hash: string): SharedRankingPayload | null {
  if (typeof hash !== 'string' || !hash.startsWith('#data=')) return null;
  if (hash.length > MAX_HASH_LENGTH) return null;

  const encoded = hash.slice('#data='.length);
  if (!encoded) return null;

  const bytes = base64UrlToBytes(encoded);
  if (!bytes) return null;

  let parsed: unknown;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    parsed = JSON.parse(text);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;

  if (obj.v !== 1) return null;
  if (typeof obj.title !== 'string' || obj.title.length > MAX_TITLE_LENGTH) return null;
  if (!Array.isArray(obj.items)) return null;
  if (obj.items.length < MIN_ITEMS || obj.items.length > MAX_ITEMS) return null;

  const items: string[] = [];
  for (const rawItem of obj.items) {
    if (typeof rawItem !== 'string') return null;
    const trimmed = rawItem.trim();
    if (!trimmed || trimmed.length > MAX_ITEM_LENGTH) return null;
    items.push(trimmed);
  }

  const n = items.length;
  if (!isValidIntegerArray(obj.order, 0, n - 1) || obj.order.length !== n) return null;
  if (new Set(obj.order).size !== n) return null;

  const expectedMax = computeMaxComparisons(n);
  if (
    typeof obj.comparisons !== 'number' ||
    !Number.isInteger(obj.comparisons) ||
    obj.comparisons < 0 ||
    obj.comparisons > expectedMax
  ) {
    return null;
  }

  if (
    typeof obj.maxComparisons !== 'number' ||
    !Number.isInteger(obj.maxComparisons) ||
    obj.maxComparisons < obj.comparisons ||
    obj.maxComparisons > expectedMax
  ) {
    return null;
  }

  if (!isValidIntegerArray(obj.ties, 0, n - 1)) return null;
  if (!isValidIntegerArray(obj.closeCalls, 0, n - 1)) return null;

  return {
    v: 1,
    title: sanitizeTitle(obj.title),
    items,
    order: [...obj.order],
    comparisons: obj.comparisons,
    maxComparisons: obj.maxComparisons,
    ties: Array.from(new Set(obj.ties)),
    closeCalls: Array.from(new Set(obj.closeCalls)),
  };
}

function isValidNumberArrayOrNull(val: unknown, maxIdx: number): val is number[] | null {
  if (val === null) return true;
  return isValidIntegerArray(val, 0, maxIdx);
}

function validateTieRecords(raw: unknown, maxIdx: number): TieRecord[] | null {
  if (!Array.isArray(raw)) return null;
  const out: TieRecord[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const rec = entry as Record<string, unknown>;
    const side: unknown = rec.pickedSide;
    if (
      typeof rec.stepId !== 'number' ||
      !Number.isInteger(rec.stepId) ||
      rec.stepId < 0 ||
      typeof rec.leftIndex !== 'number' ||
      !Number.isInteger(rec.leftIndex) ||
      rec.leftIndex < 0 ||
      rec.leftIndex > maxIdx ||
      typeof rec.rightIndex !== 'number' ||
      !Number.isInteger(rec.rightIndex) ||
      rec.rightIndex < 0 ||
      rec.rightIndex > maxIdx ||
      (side !== 'left' && side !== 'right')
    ) {
      return null;
    }
    out.push({
      stepId: rec.stepId,
      leftIndex: rec.leftIndex,
      rightIndex: rec.rightIndex,
      pickedSide: side as ChoiceSide,
    });
  }
  return out;
}

function validateCloseCallRecords(raw: unknown, maxIdx: number): CloseCallRecord[] | null {
  if (!Array.isArray(raw)) return null;
  const out: CloseCallRecord[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const rec = entry as Record<string, unknown>;
    if (
      typeof rec.stepId !== 'number' ||
      !Number.isInteger(rec.stepId) ||
      rec.stepId < 0 ||
      typeof rec.winnerIndex !== 'number' ||
      !Number.isInteger(rec.winnerIndex) ||
      rec.winnerIndex < 0 ||
      rec.winnerIndex > maxIdx ||
      typeof rec.loserIndex !== 'number' ||
      !Number.isInteger(rec.loserIndex) ||
      rec.loserIndex < 0 ||
      rec.loserIndex > maxIdx
    ) {
      return null;
    }
    out.push({
      stepId: rec.stepId,
      winnerIndex: rec.winnerIndex,
      loserIndex: rec.loserIndex,
    });
  }
  return out;
}

function validateSnapshot(raw: unknown, maxIdx: number, maxComparisons: number): MergeRankSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const s = raw as Record<string, unknown>;

  if (!Array.isArray(s.runs)) return null;
  const runs: number[][] = [];
  for (const run of s.runs) {
    if (!isValidIntegerArray(run, 0, maxIdx)) return null;
    runs.push([...run]);
  }

  if (!isValidNumberArrayOrNull(s.left, maxIdx)) return null;
  if (!isValidNumberArrayOrNull(s.right, maxIdx)) return null;
  if (!isValidIntegerArray(s.merged, 0, maxIdx)) return null;

  if (
    typeof s.lIdx !== 'number' ||
    !Number.isInteger(s.lIdx) ||
    s.lIdx < 0 ||
    (s.left !== null && s.lIdx > s.left.length)
  ) {
    return null;
  }
  if (
    typeof s.rIdx !== 'number' ||
    !Number.isInteger(s.rIdx) ||
    s.rIdx < 0 ||
    (s.right !== null && s.rIdx > s.right.length)
  ) {
    return null;
  }

  if (typeof s.stepId !== 'number' || !Number.isInteger(s.stepId) || s.stepId < 0) return null;
  if (
    typeof s.comparisons !== 'number' ||
    !Number.isInteger(s.comparisons) ||
    s.comparisons < 0 ||
    s.comparisons > maxComparisons
  ) {
    return null;
  }

  const ties = validateTieRecords(s.ties, maxIdx);
  const closeCalls = validateCloseCallRecords(s.closeCalls, maxIdx);
  if (!ties || !closeCalls) return null;

  return {
    runs,
    left: s.left ? [...s.left] : null,
    right: s.right ? [...s.right] : null,
    merged: [...s.merged],
    lIdx: s.lIdx,
    rIdx: s.rIdx,
    stepId: s.stepId,
    comparisons: s.comparisons,
    ties,
    closeCalls,
  };
}

function validateMergeRankState(raw: unknown): MergeRankState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.items) || obj.items.length < MIN_ITEMS || obj.items.length > MAX_ITEMS) {
    return null;
  }
  const items: string[] = [];
  for (const item of obj.items) {
    if (typeof item !== 'string' || !item.trim() || item.length > MAX_ITEM_LENGTH) return null;
    items.push(item);
  }

  if (typeof obj.title !== 'string' || obj.title.length > MAX_TITLE_LENGTH) return null;

  const expectedMax = computeMaxComparisons(items.length);
  if (obj.maxComparisons !== expectedMax) return null;

  const maxIdx = items.length - 1;
  const snap = validateSnapshot(obj, maxIdx, expectedMax);
  if (!snap) return null;

  if (!Array.isArray(obj.history)) return null;
  const history: MergeRankSnapshot[] = [];
  for (const h of obj.history) {
    const validated = validateSnapshot(h, maxIdx, expectedMax);
    if (!validated) return null;
    history.push(validated);
  }

  return {
    items,
    title: obj.title,
    maxComparisons: expectedMax,
    ...snap,
    history,
  };
}

export function loadPersistedData(): PersistedDraft {
  const fallback: PersistedDraft = {
    v: 1,
    muted: false,
    draftText: '',
    draftTitle: '',
    activeState: null,
  };

  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      localStorage.removeItem(STORAGE_KEY);
      return fallback;
    }

    const obj = parsed as Record<string, unknown>;
    if (obj.v !== 1) {
      localStorage.removeItem(STORAGE_KEY);
      return fallback;
    }

    const muted = typeof obj.muted === 'boolean' ? obj.muted : false;
    const draftText = typeof obj.draftText === 'string' ? obj.draftText : '';
    const draftTitle = typeof obj.draftTitle === 'string' ? sanitizeTitle(obj.draftTitle) : '';
    const activeState = obj.activeState !== null ? validateMergeRankState(obj.activeState) : null;

    if (obj.activeState !== null && activeState === null) {
      // Discard corrupted progress cleanly while retaining valid draft text/mute.
      const repaired: PersistedDraft = { v: 1, muted, draftText, draftTitle, activeState: null };
      savePersistedData(repaired);
      return repaired;
    }

    return {
      v: 1,
      muted,
      draftText,
      draftTitle,
      activeState,
    };
  } catch {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access failures in private browsing or locked sandboxes.
    }
    return fallback;
  }
}

export function savePersistedData(data: PersistedDraft): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode failures gracefully.
  }
}

export async function shareOrCopyText(shareData: {
  title: string;
  text: string;
  url?: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(shareData);
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard fallback on unsupported/non-abort errors.
    }
  }

  const copyPayload = shareData.url ? `${shareData.text}\n${shareData.url}` : shareData.text;
  return copyToClipboard(copyPayload);
}

export async function copyToClipboard(text: string): Promise<'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // Fall through to textarea execCommand fallback.
    }
  }

  if (typeof document === 'undefined') return 'failed';
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}
