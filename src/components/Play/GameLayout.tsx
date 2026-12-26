import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Handshake,
  Home,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameOutcome } from '../../types/companion';
import { SubpageBackdrop } from '../Layout/CompanionPagePrimitives';

export interface CompanionCue {
  name: string;
  portraitUrl?: string;
  line: string;
}

interface GameLayoutProps {
  title: string;
  subtitle: string;
  hudItems?: Array<{ label: string; value: string | number; highlight?: boolean }>;
  rules?: string[];
  controlsHint?: string;
  isPlaying?: boolean;
  isPaused?: boolean;
  supportsPause?: boolean;
  soundEnabled?: boolean;
  onTogglePause?: () => void;
  onRestart?: () => void;
  onBackToHub: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const GameLayout: React.FC<GameLayoutProps> = ({
  title,
  subtitle,
  hudItems = [],
  rules = [],
  controlsHint,
  isPlaying = false,
  isPaused = false,
  supportsPause = false,
  soundEnabled = true,
  onTogglePause,
  onRestart,
  onBackToHub,
  maxWidthClass = 'max-w-3xl',
  children,
}) => {
  const [showRules, setShowRules] = useState(false);

  return (
    <SubpageBackdrop>
      <div className={`${maxWidthClass} w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5`}>
        {/* Top bar: Exit + unboxed HUD readout */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHub}
            className="h-10 px-3.5 rounded-xl atmiya-card hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to Games</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            {hudItems.map((item, idx) => (
              <React.Fragment key={item.label}>
                {idx > 0 && (
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                )}
                <span className="tabular-nums whitespace-nowrap">
                  <span className="text-[var(--text-muted)]">{item.label} </span>
                  <span
                    className={
                      item.highlight
                        ? 'font-semibold text-[var(--accent-ink)]'
                        : 'font-semibold text-[var(--text-primary)]'
                    }
                  >
                    {item.value}
                  </span>
                </span>
              </React.Fragment>
            ))}
            <span aria-hidden="true" className="text-[var(--text-muted)]">
              ·
            </span>
            <span
              className="inline-flex items-center gap-1 text-[var(--text-muted)]"
              title={soundEnabled ? 'Sound effects on' : 'Sound effects muted'}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="sr-only">{soundEnabled ? 'Sound on' : 'Sound muted'}</span>
            </span>
          </div>
        </div>

        {/* Single-level game container */}
        <section className="rounded-2xl atmiya-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.015em] text-[var(--text-primary)] leading-tight">
                {title}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                {subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {rules.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowRules((v) => !v)}
                  aria-expanded={showRules}
                  className="h-10 px-3 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{showRules ? 'Hide Rules' : 'Rules'}</span>
                </button>
              )}
              {supportsPause && (isPlaying || isPaused) && onTogglePause && (
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="h-10 px-3.5 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5 shrink-0" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 shrink-0" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              )}
              {onRestart && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="h-10 px-3.5 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Restart</span>
                </button>
              )}
            </div>
          </div>

          {showRules && rules.length > 0 && (
            <div className="rounded-xl atmiya-card-subtle p-4 space-y-2 animate-fadeIn">
              <p className="text-xs font-semibold text-[var(--text-primary)]">How to play</p>
              <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc list-inside leading-relaxed">
                {rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              {controlsHint && (
                <p className="text-xs text-[var(--text-muted)] pt-1">
                  Controls: {controlsHint}
                </p>
              )}
            </div>
          )}

          {children}
        </section>
      </div>
    </SubpageBackdrop>
  );
};

interface GameReadyScreenProps {
  heading: string;
  description: string;
  controlsHint?: string;
  companion?: CompanionCue;
  options?: React.ReactNode;
  startLabel?: string;
  onStart: () => void;
}

export const GameReadyScreen: React.FC<GameReadyScreenProps> = ({
  heading,
  description,
  controlsHint,
  companion,
  options,
  startLabel = 'Start Game',
  onStart,
}) => (
  <div className="py-7 sm:py-9 px-4 sm:px-6 rounded-2xl atmiya-card-subtle text-center space-y-5">
    {companion && (
      <CompanionLine portraitUrl={companion.portraitUrl} name={companion.name} line={companion.line} centered />
    )}

    <div className="space-y-1.5 max-w-md mx-auto">
      <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] [text-wrap:balance]">
        {heading}
      </h2>
      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
        {description}
      </p>
      {controlsHint && (
        <p className="text-xs text-[var(--text-muted)] pt-0.5">{controlsHint}</p>
      )}
    </div>

    {options && <div className="flex flex-col items-center gap-3">{options}</div>}

    <div>
      <button
        type="button"
        onClick={onStart}
        className="h-11 px-7 rounded-xl atmiya-btn-primary text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
      >
        <Play className="w-4 h-4 shrink-0" />
        <span>{startLabel}</span>
      </button>
    </div>
  </div>
);

interface GameResultScreenProps {
  outcome: GameOutcome;
  title: string;
  summary: string;
  stats: Array<{ label: string; value: string | number }>;
  xpEarned: number;
  companion?: CompanionCue;
  prefersReducedMotion?: boolean;
  onPlayAgain: () => void;
  onBackToHub: () => void;
  onReturnHome: () => void;
}

export const GameResultScreen: React.FC<GameResultScreenProps> = ({
  outcome,
  title,
  summary,
  stats,
  xpEarned,
  companion,
  prefersReducedMotion = false,
  onPlayAgain,
  onBackToHub,
  onReturnHome,
}) => {
  const iconNode =
    outcome === 'win' ? (
      <Trophy className="w-7 h-7" />
    ) : outcome === 'draw' ? (
      <Handshake className="w-7 h-7" />
    ) : (
      <CheckCircle2 className="w-7 h-7" />
    );

  const toneClass =
    outcome === 'win'
      ? 'bg-amber-500/15 border-amber-500/35 text-[var(--accent-warm)]'
      : outcome === 'loss'
      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-ink)]'
      : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300';

  const outcomeLabel =
    outcome === 'win'
      ? 'Victory'
      : outcome === 'loss'
      ? 'Round Finished'
      : outcome === 'draw'
      ? 'Draw'
      : 'Completed';

  return (
    <div
      className={`py-8 px-4 sm:px-6 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-center space-y-5 ${
        prefersReducedMotion ? '' : 'animate-fadeIn'
      }`}
    >
      <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${toneClass}`}>
        {iconNode}
      </div>

      <div className="space-y-1 max-w-md mx-auto">
        <p className="text-xs font-semibold text-[var(--accent-ink)]">{outcomeLabel}</p>
        <h2 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">{summary}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm">
        {stats.map((s) => (
          <div key={s.label} className="tabular-nums">
            <span className="text-[var(--text-muted)]">{s.label}: </span>
            <span className="font-bold text-[var(--text-primary)]">{s.value}</span>
          </div>
        ))}
        <div className="tabular-nums">
          <span className="text-[var(--text-muted)]">Reward: </span>
          <span className="font-bold text-[var(--accent-ink)]">+{xpEarned} XP</span>
        </div>
      </div>

      {companion && (
        <div className="pt-1">
          <CompanionLine
            portraitUrl={companion.portraitUrl}
            name={companion.name}
            line={companion.line}
            centered
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onPlayAgain}
          className="h-11 px-5 rounded-xl atmiya-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>Play Again</span>
        </button>
        <button
          type="button"
          onClick={onBackToHub}
          className="h-11 px-5 rounded-xl atmiya-card hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>All Games</span>
        </button>
        <button
          type="button"
          onClick={onReturnHome}
          className="h-11 px-5 rounded-xl atmiya-btn-secondary text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>Home</span>
        </button>
      </div>
    </div>
  );
};

export const GamePausedOverlay: React.FC<{ onResume: () => void; onRestart: () => void }> = ({
  onResume,
  onRestart,
}) => (
  <div className="absolute inset-0 z-20 rounded-2xl atmiya-glass-strong flex flex-col items-center justify-center gap-4 p-4">
    <p className="text-base font-bold text-[var(--text-primary)]">Game Paused</p>
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <button
        type="button"
        onClick={onResume}
        className="h-10 px-5 rounded-xl atmiya-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
      >
        <Play className="w-3.5 h-3.5" />
        <span>Resume</span>
      </button>
      <button
        type="button"
        onClick={onRestart}
        className="h-10 px-5 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Restart</span>
      </button>
    </div>
  </div>
);

export const CompanionLine: React.FC<{
  portraitUrl?: string;
  name: string;
  line: string;
  centered?: boolean;
}> = ({ portraitUrl, name, line, centered = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`inline-flex items-center gap-3 text-left max-w-md ${
        centered ? 'mx-auto' : ''
      }`}
    >
      <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-[var(--accent-border)] bg-[var(--accent-soft)] flex items-center justify-center">
        {portraitUrl && !imgFailed ? (
          <img
            src={portraitUrl}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <span className="font-display text-sm text-[var(--accent-ink)]">आ</span>
        )}
      </div>
      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
        <span className="font-semibold text-[var(--text-primary)]">{name}: </span>
        “{line}”
      </p>
    </div>
  );
};

interface GameErrorBoundaryState {
  hasError: boolean;
}

export class GameErrorBoundary extends React.Component<
  { onExit: () => void; children: React.ReactNode },
  GameErrorBoundaryState
> {
  state: GameErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): GameErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Mini-game runtime error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <SubpageBackdrop>
          <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              This mini-game ran into an issue
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Your companion chat and saved XP are safe. Head back to choose another game or try again.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onExit();
              }}
              className="h-11 px-6 rounded-xl atmiya-btn-primary text-sm font-semibold cursor-pointer"
            >
              Return to Games
            </button>
          </div>
        </SubpageBackdrop>
      );
    }
    return this.props.children;
  }
}

export interface SharedGameProps {
  soundEnabled: boolean;
  prefersReducedMotion: boolean;
  companionName: string;
  companionPortraitUrl?: string;
  onComplete: (params: {
    score: number;
    xpReward: number;
    outcome: GameOutcome;
    mode: string;
  }) => void;
  onBackToHub: () => void;
  onReturnHome: () => void;
}
