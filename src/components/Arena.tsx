import { useEffect, useState } from 'react';
import type { ChoiceSide, CurrentMatchup, MergeRankState } from '../engine/mergeRank.ts';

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
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-200 sm:text-base">
              {state.title || 'PickFlow Priority'}
            </h1>
            <p className="text-xs font-medium text-slate-400">
              Decision {currentDecision} of max {state.maxComparisons}
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white"
          >
            <span>{muted ? 'Muted' : 'Sound'}</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              M
            </kbd>
          </button>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-400 transition-[width] duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 py-1 lg:grid-cols-2 lg:gap-5">
        <button
          type="button"
          onClick={() => handlePick('left')}
          aria-label={`Choose option A: ${matchup.leftText}`}
          className="pf-card group flex min-h-[132px] min-w-0 flex-col justify-between rounded-2xl border border-sky-500/35 bg-[#0f172a] p-4 text-left hover:border-sky-400 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-bold tracking-wide text-sky-300">
              OPTION A
            </span>
            <span className="kbd-hint items-center gap-1 rounded-md border border-slate-700 bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              A / ←
            </span>
          </div>

          <p className="my-auto min-w-0 break-words py-2 text-lg font-bold leading-snug text-slate-50 sm:text-2xl">
            {matchup.leftText}
          </p>

          <span className="text-xs font-semibold text-sky-300/90 group-hover:text-sky-200">
            Tap to prioritize →
          </span>
        </button>

        <button
          type="button"
          onClick={() => handlePick('right')}
          aria-label={`Choose option B: ${matchup.rightText}`}
          className="pf-card group flex min-h-[132px] min-w-0 flex-col justify-between rounded-2xl border border-violet-500/35 bg-[#191229] p-4 text-left hover:border-violet-400 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-lg bg-violet-500/15 px-2.5 py-1 text-xs font-bold tracking-wide text-violet-300">
              OPTION B
            </span>
            <span className="kbd-hint items-center gap-1 rounded-md border border-slate-700 bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              B / →
            </span>
          </div>

          <p className="my-auto min-w-0 break-words py-2 text-lg font-bold leading-snug text-slate-50 sm:text-2xl">
            {matchup.rightText}
          </p>

          <span className="text-xs font-semibold text-violet-300/90 group-hover:text-violet-200">
            Tap to prioritize →
          </span>
        </button>
      </main>

      <footer className="shrink-0 pt-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            disabled={state.history.length === 0}
            onClick={handleUndoClick}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm font-semibold text-slate-200 hover:border-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>Undo</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              Z
            </kbd>
          </button>

          <button
            type="button"
            aria-pressed={isCloseCall}
            onClick={() => setIsCloseCall((prev) => !prev)}
            className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${
              isCloseCall
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-700'
            }`}
          >
            <span>Close Call</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              T
            </kbd>
          </button>

          <button
            type="button"
            onClick={handleTie}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm font-semibold text-slate-200 hover:border-slate-700"
          >
            Can&apos;t Decide
          </button>

          <button
            type="button"
            onClick={handleRestartClick}
            className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${
              restartArmed
                ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
            }`}
          >
            <span>{restartArmed ? 'Confirm?' : 'Restart'}</span>
            <kbd className="kbd-hint rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              R
            </kbd>
          </button>
        </div>
      </footer>
    </div>
  );
}
