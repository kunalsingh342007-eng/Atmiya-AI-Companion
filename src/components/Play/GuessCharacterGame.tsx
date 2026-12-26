import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, HelpCircle, XCircle } from 'lucide-react';
import { getCharacterPortraitUrl } from '../Avatar/characterPortraits';
import { getCharacterById } from '../Avatar/characterRegistry';
import { playGameSound } from '../../services/gameAudio';
import {
  buildCharacterGuessRound,
  type CharacterGuessMode,
  type CharacterGuessQuestion,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('guess-character')!;

const MODES: { id: CharacterGuessMode; label: string }[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'silhouette', label: 'Silhouettes' },
  { id: 'clues', label: 'Clues' },
];

export const GuessCharacterGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [mode, setMode] = useState<CharacterGuessMode>('mixed');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won'>('ready');
  const [questions, setQuestions] = useState<CharacterGuessQuestion[]>(() =>
    buildCharacterGuessRound('mixed')
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const currentQuestion = questions[currentIdx];

  const startRound = (nextMode: CharacterGuessMode = mode) => {
    setMode(nextMode);
    setQuestions(buildCharacterGuessRound(nextMode));
    setCurrentIdx(0);
    setSelectedId(null);
    setHintShown(false);
    setCorrectCount(0);
    setScore(0);
    setPhase('playing');
    playGameSound('tap', soundEnabled);
  };

  const handleGuess = (charId: string) => {
    if (phase !== 'playing' || !currentQuestion || selectedId !== null) return;
    setSelectedId(charId);
    const isCorrect = charId === currentQuestion.targetId;
    if (isCorrect) {
      const gained = hintShown ? 15 : 25;
      setCorrectCount((c) => c + 1);
      setScore((s) => s + gained);
      playGameSound('correct', soundEnabled);
    } else {
      playGameSound('wrong', soundEnabled);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 >= questions.length) {
      const xpReward = 16 + correctCount * 3;
      setPhase('won');
      playGameSound('win', soundEnabled);
      onComplete({
        score,
        xpReward,
        outcome: correctCount >= Math.ceil(questions.length / 2) ? 'win' : 'completed',
        mode: MODES.find((m) => m.id === mode)?.label ?? 'Mixed',
      });
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedId(null);
      setHintShown(false);
      playGameSound('tap', soundEnabled);
    }
  };

  useEffect(() => {
    if (phase !== 'playing' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        const option = currentQuestion.options[Number(e.key) - 1];
        if (option && selectedId === null) handleGuess(option.id);
      } else if (e.key === 'Enter' && selectedId !== null) {
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const targetCharacter = currentQuestion
    ? getCharacterById(currentQuestion.targetId)
    : null;
  const targetPortraitUrl = currentQuestion
    ? getCharacterPortraitUrl(currentQuestion.targetId)
    : undefined;

  return (
    <GameLayout
      title={meta.title}
      subtitle="Spot the real Ātmiya character style from clues, expressions, and silhouettes."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      soundEnabled={soundEnabled}
      onRestart={phase !== 'ready' ? () => startRound(mode) : undefined}
      onBackToHub={onBackToHub}
      hudItems={
        phase === 'playing'
          ? [
              { label: 'Round', value: `${currentIdx + 1}/${questions.length}`, highlight: true },
              { label: 'Score', value: score },
              { label: 'Right', value: correctCount },
            ]
          : [{ label: 'Characters', value: 3 }]
      }
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="How well do you know the cast?"
          description="Uses the three real Ātmiya avatars — Original, Plum (B), and Slate (C) — with portrait silhouettes and style clues."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'See if you can recognize each look even in shadow.',
          }}
          options={
            <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              {MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    mode === item.id
                      ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          }
          startLabel="Start Guessing"
          onStart={() => startRound(mode)}
        />
      ) : phase === 'won' ? (
        <GameResultScreen
          outcome={correctCount >= 4 ? 'win' : 'completed'}
          title={correctCount >= 5 ? 'Master Observer!' : 'Good Eye!'}
          summary={`You guessed ${correctCount} out of ${questions.length} characters accurately.`}
          stats={[
            { label: 'Score', value: score },
            { label: 'Correct', value: `${correctCount}/${questions.length}` },
          ]}
          xpEarned={16 + correctCount * 3}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'Every character style has its own quiet charm — thanks for noticing!',
          }}
          onPlayAgain={() => startRound(mode)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        currentQuestion && (
          <div className="space-y-5">
            <div className="rounded-2xl atmiya-card-subtle p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5">
              {currentQuestion.promptKind === 'silhouette' ? (
                <div className="relative w-32 h-40 rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shrink-0 flex items-center justify-center">
                  {targetPortraitUrl && !failedImages[currentQuestion.targetId] ? (
                    <img
                      src={targetPortraitUrl}
                      alt={
                        selectedId !== null && targetCharacter
                          ? targetCharacter.name
                          : 'Character silhouette clue'
                      }
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [currentQuestion.targetId]: true,
                        }))
                      }
                      className={`w-full h-full object-cover object-top transition duration-300 ${
                        selectedId !== null
                          ? 'brightness-100 contrast-100'
                          : 'brightness-0 contrast-200 opacity-75 dark:invert dark:opacity-55'
                      }`}
                    />
                  ) : (
                    <Eye className="w-8 h-8 text-[var(--text-muted)]" />
                  )}
                </div>
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex flex-col items-center justify-center gap-1 shrink-0 text-center px-2">
                  <HelpCircle className="w-7 h-7 text-[var(--accent-ink)]" />
                  <span className="text-[11px] font-semibold text-[var(--accent-ink)]">
                    {currentQuestion.promptKind === 'expression'
                      ? currentQuestion.expressionLabel || 'Expression'
                      : 'Clue'}
                  </span>
                </div>
              )}

              <div className="space-y-2.5 text-center sm:text-left flex-1 min-w-0">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  {currentQuestion.promptKind === 'silhouette'
                    ? 'Silhouette Round'
                    : currentQuestion.promptKind === 'expression'
                    ? 'Style & Mood Clue'
                    : 'Appearance Clue'}
                </p>
                <p className="text-sm sm:text-base font-semibold text-[var(--text-primary)] leading-relaxed">
                  {currentQuestion.promptText}
                </p>
                {selectedId === null && (
                  <div>
                    {hintShown ? (
                      <p className="text-xs text-[var(--accent-ink)] leading-relaxed">
                        Hint: {currentQuestion.hintText}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setHintShown(true)}
                        className="text-xs font-semibold text-[var(--accent-ink)] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                      >
                        Show hint (−10 pts)
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {currentQuestion.options.map((opt, idx) => {
                const isPicked = selectedId === opt.id;
                const isCorrect = opt.id === currentQuestion.targetId;
                const revealed = selectedId !== null;
                const ch = getCharacterById(opt.id);

                let style =
                  'bg-[var(--bg-surface)] hover:bg-[var(--accent-soft)] border-[var(--border-hairline)] hover:border-[var(--accent-border)] text-[var(--text-primary)]';
                if (revealed) {
                  if (isCorrect) {
                    style =
                      'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 text-emerald-950 dark:text-emerald-100';
                  } else if (isPicked) {
                    style =
                      'bg-rose-50 dark:bg-rose-950/70 border-rose-500 text-rose-950 dark:text-rose-100';
                  } else {
                    style =
                      'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)]';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleGuess(opt.id)}
                    className={`min-h-[60px] p-4 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${style}`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold leading-snug truncate">
                        {idx + 1}. {opt.name}
                      </div>
                      {ch && (
                        <div className="text-xs opacity-75 truncate mt-0.5">{ch.tagline}</div>
                      )}
                    </div>
                    {revealed && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                    )}
                    {revealed && isPicked && !isCorrect && (
                      <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-300 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedId !== null && (
              <div className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-[var(--text-primary)]">
                  {selectedId === currentQuestion.targetId
                    ? `Correct! That’s ${targetCharacter?.name}.`
                    : `It was ${targetCharacter?.name} — ${targetCharacter?.tagline}.`}
                </p>
                <button
                  type="button"
                  onClick={handleNext}
                  className="h-10 px-5 rounded-xl atmiya-btn-primary text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {currentIdx + 1 >= questions.length ? 'View Results' : 'Next Round'}
                </button>
              </div>
            )}
          </div>
        )
      )}
    </GameLayout>
  );
};
