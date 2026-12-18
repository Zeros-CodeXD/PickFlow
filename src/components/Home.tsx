import { useMemo } from 'react';
import { MAX_ITEMS, MIN_ITEMS, sanitizeItems } from '../engine/mergeRank.ts';

interface PresetOption {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  readonly items: ReadonlyArray<string>;
}

const SAMPLE_LIST: PresetOption = {
  id: 'sample',
  label: 'Try Sample',
  title: 'Friday Night Priority',
  items: [
    'Finish core feature PR',
    'Order spicy ramen',
    '30-min evening run',
    'Call parents back',
    'Watch a sci-fi film',
    'Plan Saturday deep work',
  ],
};

const PRESETS: ReadonlyArray<PresetOption> = [
  {
    id: 'study',
    label: 'Study Topics',
    title: 'Exam Prep Priority',
    items: [
      'Dynamic programming',
      'System design caches',
      'SQL query indexing',
      'Probability & Bayes',
      'OS thread locks',
      'HTTP/2 & TLS',
    ],
  },
  {
    id: 'hackathon',
    label: 'Hackathon Features',
    title: 'Hackathon MVP Scope',
    items: [
      'Core interactive flow',
      'Offline persistence',
      'Shareable result links',
      'Mobile thumb ergonomics',
      'Unit test coverage',
      '60s live demo script',
    ],
  },
  {
    id: 'weekend',
    label: 'Weekend Picks',
    title: 'Weekend Recharge',
    items: [
      'Coffee shop reading',
      'Morning trail walk',
      'Cook a new recipe',
      'Catch up on sleep',
      'Clean desk & setup',
      'Board games with friends',
    ],
  },
];

interface HomeProps {
  title: string;
  rawText: string;
  muted: boolean;
  hasResumeDraft: boolean;
  resumeTitle: string;
  resumeCount: number;
  resumeProgress: string;
  onTitleChange: (nextTitle: string) => void;
  onTextChange: (nextText: string) => void;
  onStart: () => void;
  onApplyPreset: (presetTitle: string, presetText: string) => void;
  onResume: () => void;
  onDiscardDraft: () => void;
  onToggleMute: () => void;
}

export function Home({
  title,
  rawText,
  muted,
  hasResumeDraft,
  resumeTitle,
  resumeCount,
  resumeProgress,
  onTitleChange,
  onTextChange,
  onStart,
  onApplyPreset,
  onResume,
  onDiscardDraft,
  onToggleMute,
}: HomeProps) {
  const analysis = useMemo(() => sanitizeItems(rawText), [rawText]);

  const loadPreset = (preset: PresetOption) => {
    onApplyPreset(preset.title, preset.items.join('\n'));
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 py-5 sm:px-6 sm:py-8">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-xs font-bold text-sky-300 ring-1 ring-sky-400/30">
              PF
            </span>
            <h1 className="truncate text-xl font-bold tracking-tight text-slate-50 sm:text-2xl">
              PickFlow
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Rank 3–16 choices in seconds with fast A-vs-B pairwise picks.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white"
        >
          {muted ? 'Muted' : 'Sound'}
        </button>
      </header>

      {hasResumeDraft && (
        <section
          aria-label="Unfinished ranking session"
          className="mb-5 rounded-2xl border border-sky-500/35 bg-sky-950/35 p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                Session in progress
              </p>
              <p className="mt-0.5 truncate text-sm font-medium text-slate-100">
                {resumeTitle || 'Untitled ranking'} ({resumeCount} items · {resumeProgress})
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onResume}
                className="min-h-[48px] rounded-xl bg-sky-500 px-4 text-sm font-semibold text-slate-950 hover:bg-sky-400"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onDiscardDraft}
                className="min-h-[48px] rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm font-medium text-slate-300 hover:border-slate-600 hover:text-white"
              >
                Start Over
              </button>
            </div>
          </div>
        </section>
      )}

      <main className="flex flex-1 flex-col gap-4 rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadPreset(SAMPLE_LIST)}
            className="min-h-[48px] rounded-xl bg-violet-500/20 px-4 text-sm font-semibold text-violet-200 ring-1 ring-violet-400/40 hover:bg-violet-500/30"
          >
            Try Sample (6 items)
          </button>

          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => loadPreset(preset)}
              className="min-h-[48px] rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 text-sm font-medium text-slate-300 hover:border-slate-700 hover:text-white"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="pf-title" className="mb-1.5 block text-xs font-medium text-slate-400">
            List title (optional)
          </label>
          <input
            id="pf-title"
            type="text"
            value={title}
            maxLength={80}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="e.g., Q4 Sprint Priorities"
            className="min-h-[48px] w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-base text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-1 flex-col">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="pf-items" className="text-xs font-medium text-slate-400">
              One option per line ({MIN_ITEMS}–{MAX_ITEMS} items)
            </label>
            <span
              className={`text-xs font-medium ${
                analysis.valid ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              {analysis.items.length}/{MAX_ITEMS} valid
              {analysis.duplicatesRemoved > 0
                ? ` · ${analysis.duplicatesRemoved} duplicate${
                    analysis.duplicatesRemoved === 1 ? '' : 's'
                  } removed`
                : ''}
            </span>
          </div>

          <textarea
            id="pf-items"
            rows={7}
            value={rawText}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder={'Option A\nOption B\nOption C\nOption D'}
            className="min-h-[190px] w-full flex-1 resize-y rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-base leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
          />

          {!analysis.valid && rawText.trim().length > 0 && (
            <p className="mt-2 text-xs font-medium text-amber-400">{analysis.error}</p>
          )}
        </div>

        <button
          type="button"
          disabled={!analysis.valid}
          onClick={onStart}
          className="min-h-[52px] w-full rounded-xl bg-sky-500 px-5 text-base font-bold text-slate-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
        >
          Start Ranking
        </button>
      </main>
    </div>
  );
}
