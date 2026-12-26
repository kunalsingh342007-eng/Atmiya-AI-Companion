import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { playGameSound } from '../../services/gameAudio';
import {
  calculateQuizAnswerPoints,
  pickQuizDuelRound,
  type TriviaQuestion,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GamePausedOverlay,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('quiz-duel')!;
const QUESTION_SECONDS = 15;

export const QuizDuelGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [playMode, setPlayMode] = useState<'solo' | 'local-2p'>('solo');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'done'>('ready');
  const [questions, setQuestions] = useState<TriviaQuestion[]>(() => pickQuizDuelRound(6));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(QUESTION_SECONDS);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [correctCounts, setCorrectCounts] = useState<[number, number]>([0, 0]);
  const completedRef = useRef(false);

  const currentQuestion = questions[currentIdx];
  const activePlayer: 0 | 1 = playMode === 'local-2p' ? (currentIdx % 2 === 0 ? 0 : 1) : 0;
  const revealed = selectedIdx !== null || timedOut;

  const startDuel = (nextMode: 'solo' | 'local-2p' = playMode) => {
    completedRef.current = false;
    setPlayMode(nextMode);
    setQuestions(pickQuizDuelRound(nextMode === 'local-2p' ? 8 : 6));
    setCurrentIdx(0);
    setSelectedIdx(null);
    setTimedOut(false);
    setSecondsLeft(QUESTION_SECONDS);
    setScores([0, 0]);
    setCorrectCounts([0, 0]);
    setPhase('playing');
    playGameSound('tap', soundEnabled);
  };

  const handleSelectOption = useCallback(
    (optIdx: number) => {
      if (phase !== 'playing' || !currentQuestion || revealed) return;
      setSelectedIdx(optIdx);
      const isCorrect = optIdx === currentQuestion.correctIndex;
      if (isCorrect) {
        const pts = calculateQuizAnswerPoints(true, secondsLeft);
        setScores((prev) => {
          const next: [number, number] = [...prev];
          next[activePlayer] += pts;
          return next;
        });
        setCorrectCounts((prev) => {
          const next: [number, number] = [...prev];
          next[activePlayer] += 1;
          return next;
        });
        playGameSound('correct', soundEnabled);
      } else {
        playGameSound('wrong', soundEnabled);
      }
    },
    [phase, currentQuestion, revealed, secondsLeft, activePlayer, soundEnabled]
  );

  useEffect(() => {
    if (phase !== 'playing' || revealed) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimedOut(true);
          playGameSound('wrong', soundEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, revealed, soundEnabled]);

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      if (completedRef.current) return;
      completedRef.current = true;
      const totalCorrect = correctCounts[0] + correctCounts[1];
      const bestScore = Math.max(scores[0], scores[1]);
      const xpReward = 18 + Math.min(20, totalCorrect * 3);
      const outcome =
        playMode === 'local-2p'
          ? scores[0] === scores[1]
            ? 'draw'
            : 'completed'
          : correctCounts[0] >= Math.ceil(questions.length / 2)
          ? 'win'
          : 'completed';
      setPhase('done');
      playGameSound('win', soundEnabled);
      onComplete({
        score: bestScore,
        xpReward,
        outcome,
        mode: playMode === 'local-2p' ? 'Local 2P' : 'Solo Timed',
      });
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedIdx(null);
      setTimedOut(false);
      setSecondsLeft(QUESTION_SECONDS);
      playGameSound('tap', soundEnabled);
    }
  };

  useEffect(() => {
    if (phase !== 'playing' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!revealed && ['1', '2', '3', '4'].includes(e.key)) {
        handleSelectOption(Number(e.key) - 1);
      } else if (revealed && e.key === 'Enter') {
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const hudItems =
    phase === 'playing' || phase === 'paused'
      ? playMode === 'local-2p'
        ? [
            { label: 'Q', value: `${currentIdx + 1}/${questions.length}` },
            { label: 'P1', value: scores[0], highlight: activePlayer === 0 },
            { label: 'P2', value: scores[1], highlight: activePlayer === 1 },
            { label: 'Time', value: `${secondsLeft}s` },
          ]
        : [
            { label: 'Q', value: `${currentIdx + 1}/${questions.length}`, highlight: true },
            { label: 'Score', value: scores[0] },
            { label: 'Time', value: `${secondsLeft}s` },
          ]
      : undefined;

  return (
    <GameLayout
      title={meta.title}
      subtitle="Timed trivia across math, science, culture, and nature — solo or local 2-player turns."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      supportsPause
      isPlaying={phase === 'playing'}
      isPaused={phase === 'paused'}
      soundEnabled={soundEnabled}
      onTogglePause={() => setPhase((p) => (p === 'playing' ? 'paused' : 'playing'))}
      onRestart={phase !== 'ready' ? () => startDuel(playMode) : undefined}
      onBackToHub={onBackToHub}
      hudItems={hudItems}
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="Ready for a quick trivia duel?"
          description="Faster right answers earn more points. In Local 2-Player mode, Player 1 and Player 2 alternate turns for 8 questions."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'Every question comes with a bite-sized explanation afterwards.',
          }}
          options={
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setPlayMode('solo')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                  playMode === 'solo'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                Solo (6 Qs)
              </button>
              <button
                type="button"
                onClick={() => setPlayMode('local-2p')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                  playMode === 'local-2p'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                Local 2-Player (8 Qs)
              </button>
            </div>
          }
          startLabel="Start Quiz Duel"
          onStart={() => startDuel(playMode)}
        />
      ) : phase === 'done' ? (
        <GameResultScreen
          outcome={
            playMode === 'local-2p'
              ? scores[0] === scores[1]
                ? 'draw'
                : 'completed'
              : correctCounts[0] >= 3
              ? 'win'
              : 'completed'
          }
          title={
            playMode === 'local-2p'
              ? scores[0] === scores[1]
                ? 'Tied Duel!'
                : scores[0] > scores[1]
                ? 'Player 1 Wins!'
                : 'Player 2 Wins!'
              : 'Quiz Complete!'
          }
          summary={
            playMode === 'local-2p'
              ? `Player 1 scored ${scores[0]} (${correctCounts[0]} right) vs. Player 2 scored ${scores[1]} (${correctCounts[1]} right).`
              : `You got ${correctCounts[0]} of ${questions.length} right.`
          }
          stats={
            playMode === 'local-2p'
              ? [
                  { label: 'P1 Score', value: scores[0] },
                  { label: 'P2 Score', value: scores[1] },
                ]
              : [
                  { label: 'Score', value: scores[0] },
                  { label: 'Correct', value: `${correctCounts[0]}/${questions.length}` },
                ]
          }
          xpEarned={18 + Math.min(20, (correctCounts[0] + correctCounts[1]) * 3)}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'Sharp thinking! Want to shuffle a fresh set of questions?',
          }}
          onPlayAgain={() => startDuel(playMode)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        currentQuestion && (
          <div className="relative space-y-4">
            {phase === 'paused' && (
              <GamePausedOverlay
                onResume={() => setPhase('playing')}
                onRestart={() => startDuel(playMode)}
              />
            )}

            {/* Timer bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {playMode === 'local-2p'
                    ? `Player ${activePlayer + 1}’s turn · ${currentQuestion.category}`
                    : currentQuestion.category}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums font-semibold">
                  <Clock className="w-3.5 h-3.5 text-[var(--accent-warm)]" />
                  {secondsLeft}s
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden border border-[var(--border-subtle)]">
                <div
                  className={`h-full transition-all duration-300 ${
                    secondsLeft <= 4 ? 'bg-rose-500' : 'bg-[var(--accent-primary)]'
                  }`}
                  style={{ width: `${(secondsLeft / QUESTION_SECONDS) * 100}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl atmiya-card-subtle p-5 space-y-4">
              <p className="text-sm sm:text-base font-semibold text-[var(--text-primary)] leading-relaxed">
                {currentQuestion.prompt}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isPicked = selectedIdx === idx;
                  const isCorrect = idx === currentQuestion.correctIndex;
                  let style =
                    'bg-[var(--bg-surface)] hover:bg-[var(--accent-soft)] border-[var(--border-hairline)] hover:border-[var(--accent-border)] text-[var(--text-primary)]';
                  if (revealed) {
                    if (isCorrect) {
                      style =
                        'bg-emerald-50 dark:bg-emerald-950/75 border-emerald-500 text-emerald-950 dark:text-emerald-100';
                    } else if (isPicked) {
                      style =
                        'bg-rose-50 dark:bg-rose-950/75 border-rose-500 text-rose-950 dark:text-rose-100';
                    } else {
                      style =
                        'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)]';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleSelectOption(idx)}
                      className={`min-h-[50px] px-4 py-3 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition cursor-pointer disabled:cursor-default ${style}`}
                    >
                      <span>
                        <span className="opacity-55 mr-1.5 tabular-nums">{idx + 1}.</span>
                        {opt}
                      </span>
                      {revealed && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                      )}
                      {revealed && isPicked && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {revealed && (
                <div className="p-3.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    {timedOut ? 'Time ran out. ' : ''}
                    {currentQuestion.fact}
                  </p>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="h-10 px-5 rounded-xl atmiya-btn-primary text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    {currentIdx + 1 >= questions.length ? 'See Results' : 'Next Question'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      )}
    </GameLayout>
  );
};
