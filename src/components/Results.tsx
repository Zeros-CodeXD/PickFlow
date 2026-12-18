import { computeSavings } from '../engine/mergeRank.ts';
import { copyToClipboard, encodeShareHash, shareOrCopyText } from '../engine/shareCodec.ts';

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

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 py-5 sm:px-6 sm:py-8">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
            {isSharedView ? 'Shared PickFlow Ranking' : 'Final Priority Ranking'}
          </p>
          <h1 className="mt-0.5 truncate text-xl font-bold text-slate-50 sm:text-2xl">
            {data.title || 'Ranked List'}
          </h1>
        </div>
      </header>

      {topItem && (
        <section className="mb-4 rounded-2xl border border-emerald-500/35 bg-emerald-950/25 p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">#1 Top Priority</p>
          <p className="mt-1 min-w-0 break-words text-xl font-bold text-white sm:text-2xl">
            {topItem}
          </p>
        </section>
      )}

      <section
        aria-label="Comparison efficiency stats"
        className="mb-4 grid grid-cols-3 gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 text-center"
      >
        <div>
          <p className="text-xs text-slate-400">Decisions</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-slate-50">{savings.comparisons}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">All-Pairs</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-slate-300">{savings.bruteForce}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Saved</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-emerald-400">{savings.saved}</p>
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
              className="flex min-w-0 items-start justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/60 px-3.5 py-3"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-xs font-bold text-slate-200">
                  {position + 1}
                </span>
                <span className="min-w-0 break-words text-sm font-medium leading-snug text-slate-100 sm:text-base">
                  {text}
                </span>
              </div>

              {(isClose || isTie) && (
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  {isClose && (
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-400/30">
                      Close call
                    </span>
                  )}
                  {isTie && (
                    <span className="rounded-md bg-slate-700/60 px-2 py-0.5 text-[11px] font-semibold text-slate-300 ring-1 ring-slate-600">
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
            className="min-h-[48px] rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm font-semibold text-slate-200 hover:border-slate-700"
          >
            Undo Last Pick
          </button>
        )}

        <button
          type="button"
          onClick={handleCopyMarkdown}
          className="min-h-[48px] rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm font-semibold text-slate-200 hover:border-slate-700"
        >
          Copy Markdown
        </button>

        <button
          type="button"
          onClick={handleShareLink}
          className="min-h-[48px] rounded-xl bg-sky-500 px-3 text-sm font-bold text-slate-950 hover:bg-sky-400"
        >
          Share Link
        </button>

        <button
          type="button"
          onClick={onRerank}
          className="min-h-[48px] rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 text-sm font-semibold text-violet-200 hover:bg-violet-500/25"
        >
          Re-rank this list
        </button>

        <button
          type="button"
          onClick={onNewList}
          className="min-h-[48px] rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm font-semibold text-slate-300 hover:border-slate-700"
        >
          New List
        </button>
      </footer>
    </div>
  );
}
