import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { synth } from './audio/synth.ts';
import { Arena } from './components/Arena.tsx';
import { Home } from './components/Home.tsx';
import { Results, type ResultsViewData } from './components/Results.tsx';
import { Toast } from './components/Toast.tsx';
import {
  cantDecide,
  choose,
  createMergeRankState,
  getCurrentMatchup,
  getRankedIndices,
  isComplete,
  undo,
  type ChoiceSide,
  type MergeRankState,
} from './engine/mergeRank.ts';
import {
  decodeShareHash,
  loadPersistedData,
  savePersistedData,
  type SharedRankingPayload,
} from './engine/shareCodec.ts';

type Screen = 'home' | 'arena' | 'results';

export function App() {
  const initialPersisted = useMemo(() => loadPersistedData(), []);

  const [muted, setMuted] = useState<boolean>(initialPersisted.muted);
  const [draftTitle, setDraftTitle] = useState<string>(initialPersisted.draftTitle);
  const [draftText, setDraftText] = useState<string>(initialPersisted.draftText);
  const [activeState, setActiveState] = useState<MergeRankState | null>(initialPersisted.activeState);
  const [sharedPayload, setSharedPayload] = useState<SharedRankingPayload | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  }, []);

  useEffect(() => {
    synth.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    savePersistedData({
      v: 1,
      muted,
      draftText,
      draftTitle,
      activeState,
    });
  }, [muted, draftText, draftTitle, activeState]);

  useEffect(() => {
    const applyHash = () => {
      const rawHash = window.location.hash;
      if (!rawHash) return;

      if (!rawHash.startsWith('#data=')) {
        notify('Invalid share link format');
        return;
      }

      const decoded = decodeShareHash(rawHash);
      if (!decoded) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setSharedPayload(null);
        setScreen('home');
        notify('Invalid or expired share link');
        return;
      }

      setSharedPayload(decoded);
      setScreen('results');
    };

    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [notify]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      synth.setMuted(next);
      notify(next ? 'Audio muted' : 'Audio enabled');
      return next;
    });
  }, [notify]);

  const handleStart = () => {
    try {
      const state = createMergeRankState(draftText, draftTitle);
      setSharedPayload(null);
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      setActiveState(state);
      setScreen('arena');
      synth.playPick('left');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Check your list items');
    }
  };

  const handleApplyPreset = (presetTitle: string, presetText: string) => {
    setDraftTitle(presetTitle);
    setDraftText(presetText);
  };

  const handleResume = () => {
    if (!activeState) return;
    setSharedPayload(null);
    setScreen(isComplete(activeState) ? 'results' : 'arena');
  };

  const handleDiscardDraft = () => {
    setActiveState(null);
    notify('Cleared saved session');
  };

  const handleChoose = useCallback((side: ChoiceSide, stepId: number, isCloseCall: boolean) => {
    setActiveState((prev) => {
      if (!prev) return prev;
      const next = choose(prev, side, stepId, isCloseCall);
      if (next === prev) return prev;
      if (isComplete(next)) {
        synth.playComplete();
        setScreen('results');
      } else {
        synth.playPick(side);
      }
      return next;
    });
  }, []);

  const handleCantDecide = useCallback((stepId: number, isCloseCall: boolean) => {
    setActiveState((prev) => {
      if (!prev) return prev;
      const next = cantDecide(prev, stepId, isCloseCall);
      if (next === prev) return prev;
      if (isComplete(next)) {
        synth.playComplete();
        setScreen('results');
      } else {
        synth.playPick('right');
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setActiveState((prev) => {
      if (!prev || prev.history.length === 0) return prev;
      const next = undo(prev);
      synth.playUndo();
      setScreen('arena');
      return next;
    });
  }, []);

  const handleRestart = useCallback(() => {
    setActiveState((prev) => {
      if (!prev) return prev;
      return createMergeRankState(prev.items, prev.title);
    });
    setScreen('arena');
    notify('Ranking restarted');
  }, [notify]);

  const handleRerankFromResults = () => {
    const items = sharedPayload ? sharedPayload.items : activeState?.items;
    const title = sharedPayload ? sharedPayload.title : activeState?.title ?? '';
    if (!items || items.length < 3) return;

    const fresh = createMergeRankState(items, title);
    setSharedPayload(null);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setDraftTitle(fresh.title);
    setDraftText(fresh.items.join('\n'));
    setActiveState(fresh);
    setScreen('arena');
  };

  const handleNewList = () => {
    setSharedPayload(null);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setScreen('home');
  };

  const matchup = activeState ? getCurrentMatchup(activeState) : null;

  const resultsData: ResultsViewData | null = useMemo(() => {
    if (sharedPayload) {
      return {
        title: sharedPayload.title,
        items: sharedPayload.items,
        order: sharedPayload.order,
        comparisons: sharedPayload.comparisons,
        maxComparisons: sharedPayload.maxComparisons,
        tieItemIndices: new Set(sharedPayload.ties),
        closeCallItemIndices: new Set(sharedPayload.closeCalls),
      };
    }

    if (activeState && isComplete(activeState)) {
      const tieSet = new Set<number>();
      for (const t of activeState.ties) {
        tieSet.add(t.leftIndex);
        tieSet.add(t.rightIndex);
      }
      const closeSet = new Set<number>();
      for (const c of activeState.closeCalls) {
        closeSet.add(c.winnerIndex);
        closeSet.add(c.loserIndex);
      }
      return {
        title: activeState.title,
        items: activeState.items,
        order: getRankedIndices(activeState),
        comparisons: activeState.comparisons,
        maxComparisons: activeState.maxComparisons,
        tieItemIndices: tieSet,
        closeCallItemIndices: closeSet,
      };
    }

    return null;
  }, [activeState, sharedPayload]);

  const hasResumeDraft = activeState !== null && !isComplete(activeState);

  return (
    <>
      {screen === 'arena' && activeState && matchup ? (
        <Arena
          state={activeState}
          matchup={matchup}
          muted={muted}
          onChoose={handleChoose}
          onCantDecide={handleCantDecide}
          onUndo={handleUndo}
          onRestart={handleRestart}
          onToggleMute={toggleMute}
        />
      ) : screen === 'results' && resultsData ? (
        <Results
          data={resultsData}
          canUndo={!sharedPayload && Boolean(activeState && activeState.history.length > 0)}
          isSharedView={Boolean(sharedPayload)}
          onUndoLast={handleUndo}
          onRerank={handleRerankFromResults}
          onNewList={handleNewList}
          onNotify={notify}
        />
      ) : (
        <Home
          title={draftTitle}
          rawText={draftText}
          muted={muted}
          hasResumeDraft={hasResumeDraft}
          resumeTitle={activeState?.title ?? ''}
          resumeCount={activeState?.items.length ?? 0}
          resumeProgress={
            activeState
              ? `${activeState.comparisons}/${activeState.maxComparisons} picks`
              : ''
          }
          onTitleChange={setDraftTitle}
          onTextChange={setDraftText}
          onStart={handleStart}
          onApplyPreset={handleApplyPreset}
          onResume={handleResume}
          onDiscardDraft={handleDiscardDraft}
          onToggleMute={toggleMute}
        />
      )}

      <Toast message={toastMsg} />
    </>
  );
}

export default App;
