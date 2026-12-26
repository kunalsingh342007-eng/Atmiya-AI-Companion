import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Play,
  RotateCcw,
  Search,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ROOM_ENVIRONMENT_IDS,
  type ActiveGameId,
  type GameId,
  type GameOutcome,
  type GameProgress,
} from '../../types/companion';
import { getCharacterPortraitUrl } from '../Avatar/characterPortraits';
import { resolveCharacterOrFallback } from '../Avatar/characterRegistry';
import {
  BackPillButton,
  PageHeading,
  SubpageBackdrop,
} from '../Layout/CompanionPagePrimitives';
import { BlurFade } from '../Motion/CompanionMotion';
import { GameArtwork } from './GameArtwork';
import { GameErrorBoundary, type SharedGameProps } from './GameLayout';
import {
  GAME_CATEGORIES,
  GAME_REGISTRY,
  filterGames,
  getDailyFeaturedGame,
  type GameCategory,
} from './gameRegistry';
import { MemoryMatchGame } from './MemoryMatchGame';
import { GuessCharacterGame } from './GuessCharacterGame';
import { RockPaperScissorsGame } from './RockPaperScissorsGame';
import { WordQuestGame } from './WordQuestGame';
import { TicTacToeGame } from './TicTacToeGame';
import { QuizDuelGame } from './QuizDuelGame';
import { StarCatcherGame } from './StarCatcherGame';
import { DrawAndGuessGame } from './DrawAndGuessGame';
import { CompanionQuestGame } from './CompanionQuestGame';

interface GameHubProps {
  progress: GameProgress;
  soundEnabled: boolean;
  prefersReducedMotion: boolean;
  companionName?: string;
  selectedCharacterId?: string;
  onCompleteGame: (params: {
    gameId: GameId;
    gameTitle: string;
    score: number;
    xpReward: number;
    outcome?: GameOutcome;
    mode?: string;
    isDailyFeatured?: boolean;
  }) => void;
  onReturnHome: () => void;
}

const TOTAL_ROOMS = ROOM_ENVIRONMENT_IDS.length;
const NEXT_ROOM_XP_TARGET = 50;

function formatRelativeTime(timestamp: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return `${Math.floor(diffHrs / 24)}d ago`;
}

export const GameHub: React.FC<GameHubProps> = ({
  progress,
  soundEnabled,
  prefersReducedMotion,
  companionName = 'Ātmiya',
  selectedCharacterId,
  onCompleteGame,
  onReturnHome,
}) => {
  const [activeGameId, setActiveGameId] = useState<ActiveGameId | null>(null);
  const [category, setCategory] = useState<GameCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [portraitFailed, setPortraitFailed] = useState(false);

  const activeCharacter = resolveCharacterOrFallback(selectedCharacterId);
  const companionPortraitUrl = getCharacterPortraitUrl(activeCharacter.id);
  const todayKey = new Date().toISOString().slice(0, 10);
  const featuredGame = useMemo(() => getDailyFeaturedGame(todayKey), [todayKey]);
  const dailyBonusClaimed = progress.playStats?.dailyChallengeDate === todayKey;
  const recentGames = progress.playStats?.recentGames ?? [];
  const playedUniqueCount = useMemo(() => {
    const completed = progress.playStats?.completedGameIds ?? [];
    return GAME_REGISTRY.filter((g) => completed.includes(g.id)).length;
  }, [progress.playStats?.completedGameIds]);

  const filteredGames = useMemo(
    () => filterGames(category, searchQuery),
    [category, searchQuery]
  );

  const launchGame = (id: ActiveGameId) => {
    setActiveGameId(id);
  };

  if (activeGameId) {
    const entry = GAME_REGISTRY.find((g) => g.id === activeGameId)!;
    const sharedProps: SharedGameProps = {
      soundEnabled,
      prefersReducedMotion,
      companionName,
      companionPortraitUrl,
      onComplete: ({ score, xpReward, outcome, mode }) =>
        onCompleteGame({
          gameId: entry.id,
          gameTitle: entry.title,
          score,
          xpReward,
          outcome,
          mode,
          isDailyFeatured: entry.id === featuredGame.id,
        }),
      onBackToHub: () => setActiveGameId(null),
      onReturnHome,
    };

    const renderGame = () => {
      switch (activeGameId) {
        case 'memory-match':
          return <MemoryMatchGame {...sharedProps} />;
        case 'guess-character':
          return <GuessCharacterGame {...sharedProps} />;
        case 'rock-paper-scissors':
          return <RockPaperScissorsGame {...sharedProps} />;
        case 'word-quest':
          return <WordQuestGame {...sharedProps} />;
        case 'tic-tac-toe':
          return <TicTacToeGame {...sharedProps} />;
        case 'quiz-duel':
          return <QuizDuelGame {...sharedProps} />;
        case 'star-catcher':
          return <StarCatcherGame {...sharedProps} />;
        case 'draw-guess':
          return <DrawAndGuessGame {...sharedProps} />;
        case 'companion-quest':
          return <CompanionQuestGame {...sharedProps} />;
      }
    };

    return (
      <GameErrorBoundary onExit={() => setActiveGameId(null)}>
        {renderGame()}
      </GameErrorBoundary>
    );
  }

  const nextRoomThreshold = progress.xp < 25 ? 25 : NEXT_ROOM_XP_TARGET;
  const roomProgressPct = Math.min(100, Math.round((progress.xp / nextRoomThreshold) * 100));

  return (
    <SubpageBackdrop>
      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-7">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BackPillButton label="Back" onClick={onReturnHome} />

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--accent-ink)] tabular-nums">
              {progress.xp} XP
            </span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span className="tabular-nums">{progress.gamesCompleted} played</span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span className="tabular-nums">{playedUniqueCount}/9 tried</span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Award className="w-3.5 h-3.5 text-[var(--accent-warm)]" aria-hidden="true" />
              {progress.achievements.length} badges
            </span>
          </div>
        </div>

        {/* Hero Greeting + Daily Featured Pick */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-5 py-1">
            <PageHeading
              title="Play & Win"
              subtitle="Nine calm, replayable mini-games — play solo with Ātmiya or pass the device for local two-player rounds."
            />

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full overflow-hidden border border-[var(--accent-border)] bg-[var(--accent-soft)] shrink-0 flex items-center justify-center">
                {!portraitFailed ? (
                  <img
                    src={companionPortraitUrl}
                    alt={activeCharacter.name}
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="font-display text-base text-[var(--accent-ink)]">आ</span>
                )}
              </div>
              <div className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                <p className="font-semibold text-[var(--text-primary)]">
                  Ready for a quick break with {companionName}?
                </p>
                <p>
                  {dailyBonusClaimed
                    ? 'Today’s featured bonus is claimed — every finished round still earns XP.'
                    : `Try today’s featured game (${featuredGame.title}) for +10 bonus XP.`}
                </p>
              </div>
            </div>
          </div>

          {/* Featured Daily Game Card */}
          <div className="lg:col-span-5 rounded-2xl atmiya-card overflow-hidden flex flex-col">
            <GameArtwork gameId={featuredGame.id} className="h-32 sm:h-36 w-full" />
            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs text-[var(--text-muted)]">
                  Featured today · {featuredGame.modeLabel}
                  {!dailyBonusClaimed ? ' · +10 bonus XP' : ' · Bonus claimed'}
                </div>
                <h2 className="text-lg font-bold text-[var(--text-primary)] leading-snug">
                  {featuredGame.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {featuredGame.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => launchGame(featuredGame.id)}
                className="h-10 px-4 rounded-xl atmiya-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer self-start whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>Play {featuredGame.title}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Search & Category Filter Controls */}
        <section className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] overflow-x-auto">
              {GAME_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    category === cat.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64 shrink-0">
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 9 games..."
                aria-label="Search games"
                className="w-full h-10 pl-9 pr-8 rounded-xl atmiya-input text-xs sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="tabular-nums">
              Showing {filteredGames.length} of {GAME_REGISTRY.length} games
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              Local 2-player available on 4 games
            </span>
          </div>
        </section>

        {/* 9-Game Responsive Grid */}
        {filteredGames.length === 0 ? (
          <div className="rounded-2xl atmiya-card-subtle py-12 px-4 text-center space-y-3">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              No games match “{searchQuery}”
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Try another keyword or switch back to All Games.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSearchQuery('');
              }}
              className="h-10 px-4 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset filters</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredGames.map((game, idx) => {
              const best = progress.bestScores[game.id];
              const isLocal2p = game.modes.includes('local-2p');
              return (
                <BlurFade key={game.id} delayMs={Math.min(idx * 30, 210)}>
                  <article className="group h-full rounded-2xl atmiya-card-interactive overflow-hidden flex flex-col">
                    <button
                      type="button"
                      onClick={() => launchGame(game.id)}
                      className="text-left flex-1 flex flex-col cursor-pointer focus-visible:outline-none"
                    >
                      <GameArtwork
                        gameId={game.id}
                        className="h-32 w-full border-b border-[var(--border-subtle)]"
                      />
                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs text-[var(--text-muted)]">
                            {game.categoryLabel} · {game.difficulty}
                            {isLocal2p ? ' · Local 2P' : ' · Solo'}
                          </div>
                          <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug">
                            {game.title}
                          </h3>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            {game.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                          <span className="tabular-nums text-[var(--text-muted)]">
                            {typeof best === 'number' ? (
                              <span className="font-semibold text-[var(--accent-ink)]">
                                Best {best}
                              </span>
                            ) : (
                              <span>{game.estimatedMinutes}</span>
                            )}
                          </span>
                          <span className="font-semibold text-[var(--accent-ink)] inline-flex items-center gap-1 whitespace-nowrap">
                            <span>Play</span>
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </div>
                      </div>
                    </button>
                  </article>
                </BlurFade>
              );
            })}
          </div>
        )}

        {/* Progress, Achievements & Recent Scores */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
          <div className="lg:col-span-5 rounded-2xl atmiya-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Progress &amp; Badges</h2>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                Rooms {progress.unlockedRoomIds.length}/{TOTAL_ROOMS}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                <span>{progress.xp} XP earned</span>
                <span>
                  {progress.xp >= NEXT_ROOM_XP_TARGET
                    ? 'All XP rooms unlocked'
                    : `Next room at ${nextRoomThreshold} XP`}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all duration-300"
                  style={{ width: `${roomProgressPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                Unlocked Achievements ({progress.achievements.length})
              </p>
              {progress.achievements.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Finish any mini-game above to unlock your first badge.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] max-h-40 overflow-y-auto pr-1">
                  {progress.achievements.slice(0, 6).map((ach) => (
                    <div key={ach.id} className="py-2 flex items-start gap-2.5">
                      <Trophy
                        className="w-3.5 h-3.5 text-[var(--accent-warm)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                          {ach.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                          {ach.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl atmiya-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Recent Scores</h2>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                Saved locally in browser
              </span>
            </div>

            {recentGames.length === 0 ? (
              <div className="py-6 text-center space-y-1">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  No recent sessions yet
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Play any of the 9 games above and your best scores will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentGames.slice(0, 5).map((entry) => (
                  <div
                    key={entry.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {entry.gameTitle}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {' '}· {entry.mode} · {formatRelativeTime(entry.timestamp)}
                      </span>
                    </div>
                    <div className="tabular-nums shrink-0 flex items-center gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Score {entry.score}
                      </span>
                      <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--accent-ink)] font-semibold">
                        +{entry.xpEarned} XP
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
              Multiplayer rounds run locally on this device (Solo vs. {companionName} or Local 2-Player pass-and-play). Online rooms are not enabled on this server.
            </p>
          </div>
        </section>
      </div>
    </SubpageBackdrop>
  );
};
