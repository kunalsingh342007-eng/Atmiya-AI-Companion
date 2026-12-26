import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, SkipForward } from 'lucide-react';
import { playGameSound } from '../../services/gameAudio';
import {
  isWordQuestAnswerCorrect,
  pickWordQuestRound,
  type WordQuestItem,
  type WordQuestMode,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('word-quest')!;

type ActiveWordItem = WordQuestItem & { scrambled?: string };

const MODES: { id: WordQuestMode; label: string }[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'scramble', label: 'Scrambles' },
  { id: 'riddle', label: 'Riddles' },
];

export const WordQuestGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [mode, setMode] = useState<WordQuestMode>('mixed');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won'>('ready');
  const [items, setItems] = useState<ActiveWordItem[]>(() => pickWordQuestRound('mixed'));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState<'none' | 'correct' | 'wrong' | 'skipped'>('none');
  const [hintUsed, setHintUsed] = useState(false);
  const [solvedCount, setSolvedCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);

  const current = items[currentIdx];

  const startQuest = (nextMode: WordQuestMode = mode) => {
    setMode(nextMode);
    setItems(pickWordQuestRound(nextMode, 6));
    setCurrentIdx(0);
    setGuess('');
    setFeedback('none');
    setHintUsed(false);
    setSolvedCount(0);
    setStreak(0);
    setScore(0);
    setPhase('playing');
    playGameSound('tap', soundEnabled);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || feedback === 'correct' || feedback === 'skipped') return;
    if (!guess.trim()) return;

    if (isWordQuestAnswerCorrect(guess, current.answer)) {
      const nextStreak = streak + 1;
      const gained = (hintUsed ? 20 : 30) + Math.min(20, (nextStreak - 1) * 5);
      setSolvedCount((c) => c + 1);
      setStreak(nextStreak);
      setScore((s) => s + gained);
      setFeedback('correct');
      playGameSound('correct', soundEnabled);
    } else {
      setStreak(0);
      setFeedback('wrong');
      playGameSound('wrong', soundEnabled);
    }
  };

  const handleSkip = () => {
    setStreak(0);
    setFeedback('skipped');
    playGameSound('tap', soundEnabled);
  };

  const handleNext = () => {
    if (currentIdx + 1 >= items.length) {
      const xpReward = 18 + solvedCount * 3;
      setPhase('won');
      playGameSound('win', soundEnabled);
      onComplete({
        score,
        xpReward,
        outcome: solvedCount >= 4 ? 'win' : 'completed',
        mode: MODES.find((m) => m.id === mode)?.label ?? 'Mixed',
      });
    } else {
      setCurrentIdx((i) => i + 1);
      setGuess('');
      setFeedback('none');
      setHintUsed(false);
      playGameSound('tap', soundEnabled);
    }
  };

  return (
    <GameLayout
      title={meta.title}
      subtitle="Unscramble cozy words and crack short riddles across 6 prompts."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      soundEnabled={soundEnabled}
      onRestart={phase !== 'ready' ? () => startQuest(mode) : undefined}
      onBackToHub={onBackToHub}
      hudItems={
        phase === 'playing'
          ? [
              { label: 'Word', value: `${currentIdx + 1}/${items.length}`, highlight: true },
              { label: 'Score', value: score },
              { label: 'Streak', value: streak },
            ]
          : undefined
      }
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="Follow the trail of words"
          description="Pick word scrambles, riddles, or a mixed run. Reveal a hint anytime without losing your progress."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'Riddles are even better when you say the clues aloud.',
          }}
          options={
            <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    mode === m.id
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          }
          startLabel="Start Word Quest"
          onStart={() => startQuest(mode)}
        />
      ) : phase === 'won' ? (
        <GameResultScreen
          outcome={solvedCount >= 4 ? 'win' : 'completed'}
          title={solvedCount === items.length ? 'Wordsmith!' : 'Quest Complete!'}
          summary={`You solved ${solvedCount} of ${items.length} prompts.`}
          stats={[
            { label: 'Score', value: score },
            { label: 'Solved', value: `${solvedCount}/${items.length}` },
          ]}
          xpEarned={18 + solvedCount * 3}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'Loved watching the clues click into place.',
          }}
          onPlayAgain={() => startQuest(mode)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        current && (
          <div className="space-y-5">
            <div className="rounded-2xl atmiya-card-subtle p-5 sm:p-6 space-y-4 text-center">
              <div className="text-xs text-[var(--text-muted)]">
                {current.kind === 'scramble' ? 'Word Scramble' : 'Riddle'} · {current.category} ·{' '}
                {current.answer.length} letters
              </div>

              {current.kind === 'scramble' && current.scrambled && (
                <div className="flex flex-wrap items-center justify-center gap-2 py-1">
                  {current.scrambled.split('').map((ch, idx) => (
                    <span
                      key={`${ch}_${idx}`}
                      className="w-10 h-12 sm:w-11 sm:h-13 rounded-xl atmiya-card flex items-center justify-center text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums"
                    >
                      {ch}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-sm sm:text-base font-medium text-[var(--text-primary)] leading-relaxed max-w-xl mx-auto">
                {current.clue}
              </p>

              {hintUsed && (
                <p className="text-xs text-[var(--accent-ink)] leading-relaxed">
                  Hint: {current.hint}
                </p>
              )}
            </div>

            {feedback === 'correct' || feedback === 'skipped' ? (
              <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-[var(--text-primary)]">
                  {feedback === 'correct' && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                  )}
                  <span>
                    {feedback === 'correct'
                      ? `Correct! The answer is ${current.answer}.`
                      : `Skipped — the answer was ${current.answer}.`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="h-10 px-5 rounded-xl atmiya-btn-primary text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {currentIdx + 1 >= items.length ? 'Finish Quest' : 'Next Prompt'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={guess}
                    onChange={(e) => {
                      setGuess(e.target.value);
                      if (feedback === 'wrong') setFeedback('none');
                    }}
                    placeholder="Type your answer..."
                    aria-label="Your answer"
                    autoFocus
                    className="flex-1 h-12 px-4 rounded-xl atmiya-input text-sm font-semibold uppercase tracking-wide"
                  />
                  <button
                    type="submit"
                    disabled={!guess.trim()}
                    className="h-12 px-6 rounded-xl atmiya-btn-primary text-sm font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    Check
                  </button>
                </div>

                {feedback === 'wrong' && (
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                    Not quite yet — try again or reveal a hint.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={hintUsed}
                    onClick={() => setHintUsed(true)}
                    className="text-xs font-semibold text-[var(--accent-ink)] inline-flex items-center gap-1.5 hover:opacity-80 disabled:opacity-45 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{hintUsed ? 'Hint shown' : 'Show hint'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="text-xs font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Skip &amp; reveal answer</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )
      )}
    </GameLayout>
  );
};
