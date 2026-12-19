import { computeSavings } from '../engine/mergeRank.ts';
import { copyToClipboard, encodeShareHash, shareOrCopyText } from '../engine/shareCodec.ts';
import { BrandMark, CopyIcon, RestartIcon, ShareIcon, TrophyIcon, UndoIcon } from './Icons.tsx';

export interface ResultsViewData {
  readonly title: string;
  readonly items: ReadonlyArray<string>;
  readonly order: ReadonlyArray<number>;
  readonly comparisons: number;
  readonly maxComparisons: number;
  readonly tieItemIndices: ReadonlySet<number>;
  readonly closeCallItemIndices: ReadonlySet<number>;
}

interface ResultsProps {
  data: ResultsViewData;
  canUndo: boolean;
  isSharedView: boolean;
  onUndoLast: () => void;
  onRerank: () => void;
  onNewList: () => void;
  onNotify: (msg: string) => void;
}

export function Results({
  data,
  canUndo,
  isSharedView,
  onUndoLast,
  onRerank,
  onNewList,
  onNotify,
}: ResultsProps) {
  const savings = computeSavings(data.items.length, data.comparisons, data.maxComparisons);
  const topIndex = data.order[0];
  const topItem = topIndex !== undefined ? data.items[topIndex] : undefined;

  const buildMarkdownSummary = (): string => {
    const heading = data.title ? `# ${data.title}` : '# PickFlow Priority Ranking';
    const lines = data.order.map((itemIdx, rank) => {
      const label = data.items[itemIdx] ?? '';
      const flags: string[] = [];
      if (data.closeCallItemIndices.has(itemIdx)) flags.push('close call');
      if (data.tieItemIndices.has(itemIdx)) flags.push('tie');
      const suffix = flags.length > 0 ? ` _(${flags.join(', ')})_` : '';
      return `${rank + 1}. ${label}${suffix}`;
    });
    return `${heading}\n\n${lines.join('\n')}\n\nRanked in ${savings.comparisons} decisions (saved ${savings.saved} vs ${savings.bruteForce} all-pairs).`;
  };

  const handleCopyMarkdown = async () => {
    const outcome = await copyToClipboard(buildMarkdownSummary());
    onNotify(outcome === 'copied' ? 'Copied Markdown list' : 'Copy unavailable');
  };

  const handleShareLink = async () => {
    const hash = encodeShareHash({
      v: 1,
      title: data.title,
      items: [...data.items],
      order: [...data.order],
      comparisons: data.comparisons,
      maxComparisons: data.maxComparisons,
      ties: Array.from(data.tieItemIndices),
      closeCalls: Array.from(data.closeCallItemIndices),
    });

    const baseUrl = window.location.href.split('#')[0] ?? window.location.href;
    const shareUrl = `${baseUrl}${hash}`;
    window.history.replaceState(null, '', hash);

    const status = await shareOrCopyText({
      title: data.title ? `${data.title} — PickFlow` : 'PickFlow Priority Ranking',
      text: topItem ? `#1 Priority: ${topItem}` : 'PickFlow Priority Ranking',
      url: shareUrl,
    });

    if (status === 'copied') {
      onNotify('Share link copied');
    } else if (status === 'shared') {
      onNotify('Shared ranking');
    } else if (status === 'failed') {
      onNotify('Could not copy link');
    }
  };

  const rankBadgeClass = (position: number): string => {
    if (position === 0) return 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/35';
    if (position === 1) return 'bg-teal-400/15 text-teal-200 ring-1 ring-teal-400/30';
    if (position === 2) return 'bg-indigo-400/15 text-indigo-200 ring-1 ring-indigo-400/30';
    return 'bg-slate-800 text-slate-300';
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 py-6 sm:px-6 sm:py-9">
      <header className="mb-5 flex items-center gap-3">
        <BrandMark className="h-9 w-9 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-indigo-300">
            {isSharedView ? 'Shared PickFlow ranking' : 'Final priority ranking'}
          </p>
          <h1 className="truncate text-xl font-semibold text-slate-50 sm:text-2xl">
            {data.title || 'Ranked List'}
          </h1>
        </div>
      </header>

      {topItem && (
        <section className="mb-4 rounded-2xl border border-emerald-400/35 bg-gradient-to-r from-[#132924] to-[#17212b] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <TrophyIcon className="h-4 w-4" />
            <span>Top Priority (#1)</span>
          </div>
          <p className="mt-1.5 min-w-0 break-words text-xl font-semibold text-white sm:text-2xl">
            {topItem}
          </p>
        </section>
      )}

      <section
        aria-label="Comparison efficiency stats"
        className="pf-panel mb-4 grid grid-cols-3 gap-2 rounded-2xl p-3.5 text-center"
      >
        <div>
          <p className="text-xs text-slate-400">Decisions</p>
          <p className="mt-0.5 text-lg font-semibold text-indigo-200 tabular-nums">
            {savings.comparisons}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-400">All-Pairs</p>
          <p className="mt-0.5 text-lg font-semibold text-slate-200 tabular-nums">
            {savings.bruteForce}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Saved</p>
          <p className="mt-0.5 text-lg font-semibold text-emerald-300 tabular-nums">
            {savings.saved}
          </p>
        </div>
      </section>

      <ol className="mb-5 flex flex-col gap-2">
        {data.order.map((itemIdx, position) => {
          const text = data.items[itemIdx] ?? '';
          const isClose = data.closeCallItemIndices.has(itemIdx);
          const isTie = data.tieItemIndices.has(itemIdx);

          return (
            <li
              key={`${itemIdx}-${position}`}
              className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-slate-700/60 bg-[#171d29]/90 px-3.5 py-3"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums ${rankBadgeClass(
                    position
                  )}`}
                >
                  {position + 1}
                </span>
                <span className="min-w-0 break-words text-sm font-medium leading-snug text-slate-100 sm:text-base">
                  {text}
                </span>
              </div>

              {(isClose || isTie) && (
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  {isClose && (
                    <span className="rounded-md bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-200 ring-1 ring-amber-300/30">
                      Close call
                    </span>
                  )}
                  {isTie && (
                    <span className="rounded-md bg-slate-700/60 px-2 py-0.5 text-xs font-medium text-slate-200 ring-1 ring-slate-600/80">
                      Tie
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <footer className="mt-auto grid grid-cols-2 gap-2 sm:grid-cols-3">
        {canUndo && (
          <button
            type="button"
            onClick={onUndoLast}
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#171d29] px-3 text-sm font-medium text-slate-200 hover:border-slate-500"
          >
            <UndoIcon />
            <span>Undo Last Pick</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleCopyMarkdown}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-teal-400/30 bg-teal-500/10 px-3 text-sm font-medium text-teal-200 hover:bg-teal-500/20"
        >
          <CopyIcon />
          <span>Copy Markdown</span>
        </button>

        <button
          type="button"
          onClick={handleShareLink}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-3 text-sm font-semibold text-white hover:bg-indigo-400"
        >
          <ShareIcon />
          <span>Share Link</span>
        </button>

        <button
          type="button"
          onClick={onRerank}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-orange-300/30 bg-orange-400/10 px-3 text-sm font-medium text-orange-200 hover:bg-orange-400/20"
        >
          <RestartIcon />
          <span>Re-rank this list</span>
        </button>

        <button
          type="button"
          onClick={onNewList}
          className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-700/70 bg-[#171d29] px-3 text-sm font-medium text-slate-300 hover:border-slate-500"
        >
          New List
        </button>
      </footer>
    </div>
  );
}
