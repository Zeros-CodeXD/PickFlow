import { useMemo } from 'react';
import { MAX_ITEMS, MIN_ITEMS, sanitizeItems } from '../engine/mergeRank.ts';
import { ArrowRightIcon, BrandMark, SoundOffIcon, SoundOnIcon } from './Icons.tsx';

interface PresetOption {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  readonly items: ReadonlyArray<string>;
  readonly chipClass: string;
}

const SAMPLE_LIST: PresetOption = {
  id: 'sample',
  label: 'Try Sample (6 items)',
  title: 'Friday Night Priority',
  items: [
    'Finish core feature PR',
    'Order spicy ramen',
    '30-min evening run',
    'Call parents back',
    'Watch a sci-fi film',
    'Plan Saturday deep work',
  ],
  chipClass:
    'border-indigo-400/35 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25',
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
    chipClass:
      'border-teal-400/25 bg-teal-500/10 text-teal-200 hover:border-teal-400/45 hover:bg-teal-500/15',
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
    chipClass:
      'border-orange-300/25 bg-orange-400/10 text-orange-200 hover:border-orange-300/45 hover:bg-orange-400/15',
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
    chipClass:
      'border-emerald-400/25 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/45 hover:bg-emerald-500/15',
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
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 py-6 sm:px-6 sm:py-9">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark className="h-10 w-10 shrink-0" />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold text-slate-50 sm:text-2xl">
              PickFlow
            </h1>
            <p className="text-sm text-slate-400">
              Rank 3–16 choices in seconds with simple head-to-head picks.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-700/70 bg-[#171d29] px-3.5 text-sm font-medium text-slate-200 hover:border-slate-500/80 hover:text-white"
        >
          {muted ? <SoundOffIcon /> : <SoundOnIcon />}
          <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
        </button>
      </header>

      {hasResumeDraft && (
        <section
          aria-label="Unfinished ranking session"
          className="mb-5 rounded-2xl border border-teal-400/30 bg-[#13252a] p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-teal-300">Session in progress</p>
              <p className="mt-0.5 truncate text-sm font-medium text-slate-100">
                {resumeTitle || 'Untitled ranking'} ({resumeCount} items · {resumeProgress})
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onResume}
                className="min-h-[48px] rounded-xl bg-teal-400 px-4 text-sm font-semibold text-slate-950 hover:bg-teal-300"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onDiscardDraft}
                className="min-h-[48px] rounded-xl border border-slate-600/70 bg-[#171d29] px-4 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white"
              >
                Start Over
              </button>
            </div>
          </div>
        </section>
      )}

      <main className="pf-panel flex flex-1 flex-col gap-4 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadPreset(SAMPLE_LIST)}
            className={`min-h-[48px] rounded-xl border px-4 text-sm font-medium ${SAMPLE_LIST.chipClass}`}
          >
            {SAMPLE_LIST.label}
          </button>

          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => loadPreset(preset)}
              className={`min-h-[48px] rounded-xl border px-3.5 text-sm font-medium ${preset.chipClass}`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="pf-title" className="mb-1.5 block text-sm font-medium text-slate-300">
            List title <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="pf-title"
            type="text"
            value={title}
            maxLength={80}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="e.g., Q4 Sprint Priorities"
            className="min-h-[48px] w-full rounded-xl border border-slate-700/80 bg-[#10141c] px-3.5 py-2.5 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-1 flex-col">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="pf-items" className="text-sm font-medium text-slate-300">
              One option per line ({MIN_ITEMS}–{MAX_ITEMS} items)
            </label>
            <span
              className={`text-sm font-medium tabular-nums ${
                analysis.valid ? 'text-emerald-300' : 'text-slate-400'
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
            className="min-h-[190px] w-full flex-1 resize-y rounded-xl border border-slate-700/80 bg-[#10141c] p-3.5 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />

          {!analysis.valid && rawText.trim().length > 0 && (
            <p className="mt-2 text-sm text-amber-300">{analysis.error}</p>
          )}
        </div>

        <button
          type="button"
          disabled={!analysis.valid}
          onClick={onStart}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 text-base font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
        >
          <span>Start Ranking</span>
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </main>
    </div>
  );
}
