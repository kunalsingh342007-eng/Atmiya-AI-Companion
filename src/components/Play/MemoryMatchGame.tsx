import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coffee,
  Compass,
  Flower2,
  Moon,
  Music,
  Sparkles,
  Sun,
} from 'lucide-react';
import { playGameSound } from '../../services/gameAudio';
import {
  MEMORY_DIFFICULTIES,
  calculateMemoryScore,
  createMemoryDeck,
  type MemoryCardItem,
  type MemoryDifficulty,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GamePausedOverlay,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const SYMBOL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  lotus: Flower2,
  sun: Sun,
  moon: Moon,
  chai: Coffee,
  star: Sparkles,
  compass: Compass,
  book: BookOpen,
  music: Music,
};

const meta = getGameById('memory-match')!;

export const MemoryMatchGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [difficulty, setDifficulty] = useState<MemoryDifficulty>('medium');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'won'>('ready');
  const [deck, setDeck] = useState<MemoryCardItem[]>(() => createMemoryDeck('medium'));
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isChecking, setIsChecking] = useState(false);

  const checkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reportedWinRef = useRef(false);

  useEffect(() => {
    return () => {
      if (checkTimeoutRef.current) clearTimeout(checkTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const diffCfg = MEMORY_DIFFICULTIES[difficulty];

  const startNewGame = (nextDiff: MemoryDifficulty = difficulty) => {
    if (checkTimeoutRef.current) clearTimeout(checkTimeoutRef.current);
    reportedWinRef.current = false;
    setDifficulty(nextDiff);
    setDeck(createMemoryDeck(nextDiff));
    setFlippedIndices([]);
    setMatchedPairIds([]);
    setMoves(0);
    setElapsedSeconds(0);
    setIsChecking(false);
    setPhase('playing');
    playGameSound('tap', soundEnabled);
  };

  const handleCardClick = (index: number) => {
    if (phase !== 'playing' || isChecking) return;
    const card = deck[index];
    if (!card || flippedIndices.includes(index) || matchedPairIds.includes(card.pairId)) return;

    playGameSound('flip', soundEnabled);
    const nextFlipped = [...flippedIndices, index];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setIsChecking(true);

      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = deck[firstIdx];
      const secondCard = deck[secondIdx];

      if (firstCard.pairId === secondCard.pairId) {
        const nextMatched = [...matchedPairIds, firstCard.pairId];
        setMatchedPairIds(nextMatched);
        setFlippedIndices([]);
        setIsChecking(false);
        playGameSound('match', soundEnabled);

        if (nextMatched.length === diffCfg.pairs && !reportedWinRef.current) {
          reportedWinRef.current = true;
          const finalScore = calculateMemoryScore(difficulty, nextMoves, elapsedSeconds);
          setPhase('won');
          playGameSound('win', soundEnabled);
          onComplete({
            score: finalScore,
            xpReward: diffCfg.xpReward,
            outcome: 'win',
            mode: diffCfg.label,
          });
        }
      } else {
        checkTimeoutRef.current = setTimeout(() => {
          setFlippedIndices([]);
          setIsChecking(false);
        }, prefersReducedMotion ? 450 : 680);
      }
    }
  };

  const finalScore = calculateMemoryScore(difficulty, moves, elapsedSeconds);

  return (
    <GameLayout
      title={meta.title}
      subtitle="Flip two hidden cards at a time to uncover every matching pair."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      supportsPause
      isPlaying={phase === 'playing'}
      isPaused={phase === 'paused'}
      soundEnabled={soundEnabled}
      onTogglePause={() => setPhase((p) => (p === 'playing' ? 'paused' : 'playing'))}
      onRestart={phase !== 'ready' ? () => startNewGame(difficulty) : undefined}
      onBackToHub={() => {
        if (checkTimeoutRef.current) clearTimeout(checkTimeoutRef.current);
        onBackToHub();
      }}
      hudItems={[
        { label: 'Pairs', value: `${matchedPairIds.length}/${diffCfg.pairs}`, highlight: true },
        { label: 'Moves', value: moves },
        { label: 'Time', value: `${elapsedSeconds}s` },
      ]}
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="Take a calm focus round"
          description="Select a grid size and pair every symbol in as few moves as you can."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'No rush at all — trust your visual memory and enjoy the rhythm.',
          }}
          options={
            <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              {(Object.keys(MEMORY_DIFFICULTIES) as MemoryDifficulty[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDifficulty(key)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    difficulty === key
                      ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {MEMORY_DIFFICULTIES[key].label}
                </button>
              ))}
            </div>
          }
          startLabel="Start Memory Match"
          onStart={() => startNewGame(difficulty)}
        />
      ) : phase === 'won' ? (
        <GameResultScreen
          outcome="win"
          title="All pairs matched!"
          summary={`You cleared the ${diffCfg.label.toLowerCase()} board cleanly.`}
          stats={[
            { label: 'Score', value: finalScore },
            { label: 'Moves', value: moves },
            { label: 'Time', value: `${elapsedSeconds}s` },
          ]}
          xpEarned={diffCfg.xpReward}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'That was wonderfully sharp. Ready for another board?',
          }}
          onPlayAgain={() => startNewGame(difficulty)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        <div className="relative">
          {phase === 'paused' && (
            <GamePausedOverlay
              onResume={() => setPhase('playing')}
              onRestart={() => startNewGame(difficulty)}
            />
          )}

          <div className={`grid ${diffCfg.gridClass} gap-2.5 sm:gap-3`}>
            {deck.map((card, idx) => {
              const isFlipped = flippedIndices.includes(idx);
              const isMatched = matchedPairIds.includes(card.pairId);
              const isRevealed = isFlipped || isMatched;
              const Icon = SYMBOL_ICONS[card.pairId] ?? Sparkles;

              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleCardClick(idx)}
                  disabled={isRevealed || phase !== 'playing'}
                  aria-label={
                    isRevealed
                      ? `${card.label} card${isMatched ? ', matched' : ''}`
                      : `Hidden card ${idx + 1}`
                  }
                  className={`h-24 sm:h-28 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 transition cursor-pointer select-none disabled:cursor-default ${
                    isRevealed
                      ? `${card.accentClass} shadow-sm`
                      : 'bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] border-[var(--border-hairline)] hover:border-[var(--accent-border)] text-[var(--text-muted)]'
                  }`}
                >
                  {isRevealed ? (
                    <>
                      <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
                      <span className="text-xs font-semibold flex items-center gap-1">
                        {card.label}
                        {isMatched && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                        )}
                      </span>
                    </>
                  ) : (
                    <span className="font-display text-xl text-[var(--accent-ink)]/70">आ</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </GameLayout>
  );
};
