import { useEffect, useState } from 'react';
import type { ChoiceSide, CurrentMatchup, MergeRankState } from '../engine/mergeRank.ts';
import {
  ArrowRightIcon,
  BrandMark,
  CloseCallIcon,
  RestartIcon,
  SoundOffIcon,
  SoundOnIcon,
  TieIcon,
  UndoIcon,
} from './Icons.tsx';

interface ArenaProps {
  state: MergeRankState;
  matchup: CurrentMatchup;
  muted: boolean;
  onChoose: (side: ChoiceSide, stepId: number, isCloseCall: boolean) => void;
  onCantDecide: (stepId: number, isCloseCall: boolean) => void;
  onUndo: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
}

export function Arena({
  state,
  matchup,
  muted,
  onChoose,
  onCantDecide,
  onUndo,
  onRestart,
  onToggleMute,
}: ArenaProps) {
  const [isCloseCall, setIsCloseCall] = useState(false);
  const [restartArmed, setRestartArmed] = useState(false);

  // Reset transient per-step toggles whenever the active step changes.
  useEffect(() => {
    setIsCloseCall(false);
    setRestartArmed(false);
  }, [matchup.stepId]);

  useEffect(() => {
    if (!restartArmed) return;
    const timer = window.setTimeout(() => setRestartArmed(false), 3000);
    return () => window.clearTimeout(timer);
  }, [restartArmed]);

  const handlePick = (side: ChoiceSide) => {
    const closeFlag = isCloseCall;
    setIsCloseCall(false);
    onChoose(side, matchup.stepId, closeFlag);
  };

  const handleTie = () => {
    const closeFlag = isCloseCall;
    setIsCloseCall(false);
    onCantDecide(matchup.stepId, closeFlag);
  };

  const handleUndoClick = () => {
    setIsCloseCall(false);
    setRestartArmed(false);
    onUndo();
  };

  const handleRestartClick = () => {
    if (!restartArmed) {
      setRestartArmed(true);
      return;
    }
    setRestartArmed(false);
    setIsCloseCall(false);
    onRestart();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'a' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (e.key.startsWith('Arrow')) e.preventDefault();
        setIsCloseCall(false);
        onChoose('left', matchup.stepId, isCloseCall);
        return;
      }

      if (key === 'b' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (e.key.startsWith('Arrow')) e.preventDefault();
        setIsCloseCall(false);
        onChoose('right', matchup.stepId, isCloseCall);
        return;
      }

      if (key === 'z' || e.key === 'Backspace') {
        if (e.key === 'Backspace') e.preventDefault();
        if (state.history.length > 0) {
          setIsCloseCall(false);
          setRestartArmed(false);
          onUndo();
        }
        return;
      }

      if (key === 't') {
        setIsCloseCall((prev) => !prev);
        return;
      }

      if (key === 'm') {
        onToggleMute();
        return;
      }

      if (key === 'r') {
        if (!restartArmed) {
          setRestartArmed(true);
        } else {
          setRestartArmed(false);
          setIsCloseCall(false);
          onRestart();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isCloseCall,
    matchup.stepId,
    onChoose,
    onRestart,
    onToggleMute,
    onUndo,
    restartArmed,
    state.history.length,
  ]);

  const currentDecision = Math.min(state.comparisons + 1, Math.max(1, state.maxComparisons));
  const rawPct =
    state.maxComparisons > 0 ? Math.round((state.comparisons / state.maxComparisons) * 100) : 0;
  const progressPct = Math.min(100, Math.max(0, rawPct));

  return (
    <div className="arena-shell mx-auto flex w-full max-w-5xl flex-col justify-between overflow-x-hidden px-3 py-3 sm:px-6 sm:py-5">
      <header className="shrink-0 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-100 sm:text-base">
                {state.title || 'PickFlow Priority'}
              </h1>
              <p className="text-xs text-slate-400 tabular-nums">
                Decision {currentDecision} of max {state.maxComparisons}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#171d29] px-3 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white"
          >
            {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
              M
            </kbd>
          </button>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800/90"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-400 via-indigo-400 to-orange-300 transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 py-1 lg:grid-cols-2 lg:gap-5">
        <button
          type="button"
          onClick={() => handlePick('left')}
          aria-label={`Choose option A: ${matchup.leftText}`}
          className="pf-card group flex min-h-[132px] min-w-0 flex-col justify-between rounded-2xl border border-teal-400/30 bg-gradient-to-br from-[#13252b] to-[#141d29] p-5 text-left hover:border-teal-300/70 sm:p-7"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-lg bg-teal-400/15 px-2.5 py-1 text-xs font-semibold text-teal-200">
              Option A
            </span>
            <span className="kbd-hint items-center gap-1 rounded-md border border-slate-700 bg-slate-900/80 px-2 py-0.5 text-xs text-slate-300">
              A / ←
            </span>
          </div>

          <p className="my-auto min-w-0 break-words py-2 text-lg font-semibold leading-snug text-slate-50 sm:text-2xl">
            {matchup.leftText}
          </p>

          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-300 group-hover:text-teal-200">
            <span>Choose this option</span>
            <ArrowRightIcon className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => handlePick('right')}
          aria-label={`Choose option B: ${matchup.rightText}`}
          className="pf-card group flex min-h-[132px] min-w-0 flex-col justify-between rounded-2xl border border-orange-300/30 bg-gradient-to-br from-[#281b1e] to-[#1c1a27] p-5 text-left hover:border-orange-300/70 sm:p-7"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-lg bg-orange-300/15 px-2.5 py-1 text-xs font-semibold text-orange-200">
              Option B
            </span>
            <span className="kbd-hint items-center gap-1 rounded-md border border-slate-700 bg-slate-900/80 px-2 py-0.5 text-xs text-slate-300">
              B / →
            </span>
          </div>

          <p className="my-auto min-w-0 break-words py-2 text-lg font-semibold leading-snug text-slate-50 sm:text-2xl">
            {matchup.rightText}
          </p>

          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-200 group-hover:text-orange-100">
            <span>Choose this option</span>
            <ArrowRightIcon className="h-4 w-4" />
          </span>
        </button>
      </main>

      <footer className="shrink-0 pt-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            disabled={state.history.length === 0}
            onClick={handleUndoClick}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#171d29] px-3 text-sm font-medium text-slate-200 hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <UndoIcon />
            <span>Undo</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
              Z
            </kbd>
          </button>

          <button
            type="button"
            aria-pressed={isCloseCall}
            onClick={() => setIsCloseCall((prev) => !prev)}
            className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium ${
              isCloseCall
                ? 'border-amber-300/80 bg-amber-400/18 text-amber-200'
                : 'border-slate-700/70 bg-[#171d29] text-slate-200 hover:border-amber-300/50'
            }`}
          >
            <CloseCallIcon />
            <span>Close Call</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
              T
            </kbd>
          </button>

          <button
            type="button"
            onClick={handleTie}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/70 bg-[#171d29] px-3 text-sm font-medium text-slate-200 hover:border-indigo-300/50"
          >
            <TieIcon />
            <span>Can&apos;t Decide</span>
          </button>

          <button
            type="button"
            onClick={handleRestartClick}
            className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium ${
              restartArmed
                ? 'border-rose-400/80 bg-rose-500/20 text-rose-200'
                : 'border-slate-700/70 bg-[#171d29] text-slate-300 hover:border-rose-400/40'
            }`}
          >
            <RestartIcon />
            <span>{restartArmed ? 'Confirm?' : 'Restart'}</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
              R
            </kbd>
          </button>
        </div>
      </footer>
    </div>
  );
}
