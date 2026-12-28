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
  type GameAccentTone,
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

const ACCENT_HOVER_CLASS: Record<GameAccentTone, string> = {
  plum: 'hover:border-[#8e4a62]/45 dark:hover:border-[#d094a8]/45',
  terracotta: 'hover:border-[#b5654d]/45 dark:hover:border-[#d4896c]/45',
  gold: 'hover:border-[#a67c37]/50 dark:hover:border-[#e6be72]/45',
  sage: 'hover:border-[#6f8772]/45 dark:hover:border-[#9eb8a1]/45',
  slate: 'hover:border-[#6d646b]/45 dark:hover:border-[#b8b0b6]/45',
  rose: 'hover:border-[#b86c86]/45 dark:hover:border-[#e4b5c4]/45',
};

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
      <div className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-6 sm:space-y-7">
        {/* Top Row: Back + Unboxed Progress Readout */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <BackPillButton label="Back" onClick={onReturnHome} />

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-secondary)]">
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

        {/* Hero Greeting + Daily Featured Game Spotlight */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          <div className="lg:col-span-7 rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-5 border border-[var(--border-hairline)] bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-[var(--accent-soft)]">
            <PageHeading
              title="Play & Win"
              subtitle="Nine cozy, replayable mini-games — play solo with Ātmiya or pass the device for local two-player rounds."
            />

            <div className="flex items-center gap-3.5 pt-1">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-[var(--accent-border)] bg-[var(--accent-soft)] shrink-0 flex items-center justify-center shadow-xs">
                {!portraitFailed ? (
                  <img
                    src={companionPortraitUrl}
                    alt={activeCharacter.name}
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="font-display text-lg text-[var(--accent-ink)]">आ</span>
                )}
              </div>
              <div className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed min-w-0">
                <p className="font-semibold text-[var(--text-primary)]">
                  Ready for a quick break with {companionName}?
                </p>
                <p className="mt-0.5">
                  {dailyBonusClaimed
                    ? 'Today’s featured bonus is claimed — every finished round still earns XP.'
                    : `Try today’s pick (${featuredGame.title}) for +10 bonus XP.`}
                </p>
              </div>
            </div>
          </div>

          {/* Featured Daily Game Card */}
          <button
            type="button"
            onClick={() => launchGame(featuredGame.id)}
            className="group lg:col-span-5 text-left rounded-3xl atmiya-card-interactive overflow-hidden flex flex-col cursor-pointer active:scale-[0.99] transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <GameArtwork
              gameId={featuredGame.id}
              className="h-36 sm:h-40 w-full transition-transform duration-300 motion-reduce:transition-none group-hover:scale-[1.03]"
            />
            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5">
              <div className="space-y-1">
                <div className="text-xs font-medium text-[var(--accent-ink)]">
                  Featured today · {featuredGame.modeLabel}
                  {!dailyBonusClaimed ? ' · +10 bonus XP' : ' · Bonus claimed'}
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] leading-snug">
                  {featuredGame.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                  {featuredGame.description}
                </p>
              </div>
              <span className="min-h-[44px] px-5 rounded-xl atmiya-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 self-start whitespace-nowrap">
                <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>Play {featuredGame.title}</span>
              </span>
            </div>
          </button>
        </section>

        {/* Mobile-First Swipeable Categories & Search */}
        <section className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Game categories"
              className="flex flex-nowrap sm:flex-wrap items-center gap-1 p-1 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-0.5 px-1 sm:mx-0 sm:px-1"
            >
              {GAME_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={category === cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.97] ${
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
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 9 games..."
                aria-label="Search games"
                className="w-full h-11 pl-10 pr-9 rounded-2xl atmiya-input text-xs sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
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
          <div className="rounded-3xl atmiya-card-subtle py-12 px-4 text-center space-y-3">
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
              className="min-h-[44px] px-5 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                <BlurFade key={game.id} delayMs={Math.min(idx * 25, 180)}>
                  <article
                    className={`group h-full rounded-3xl atmiya-card-interactive overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 ${ACCENT_HOVER_CLASS[game.accentTone]}`}
                  >
                    <button
                      type="button"
                      onClick={() => launchGame(game.id)}
                      className="text-left flex-1 flex flex-col cursor-pointer active:scale-[0.985] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-primary)]"
                    >
                      <div className="overflow-hidden border-b border-[var(--border-subtle)]">
                        <GameArtwork
                          gameId={game.id}
                          className="h-36 w-full transition-transform duration-300 motion-reduce:transition-none group-hover:scale-[1.04]"
                        />
                      </div>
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

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                          <span className="tabular-nums text-[var(--text-muted)]">
                            {typeof best === 'number' ? (
                              <span className="font-semibold text-[var(--accent-ink)]">
                                Best {best}
                              </span>
                            ) : (
                              <span>{game.estimatedMinutes} · {game.xpRange}</span>
                            )}
                          </span>
                          <span className="min-h-[34px] px-3.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] group-hover:bg-[var(--accent-primary)] group-hover:text-white font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0">
                            <span>Play</span>
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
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
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 pt-1">
          <div className="lg:col-span-5 rounded-3xl atmiya-card p-5 space-y-4">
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
              <div className="w-full h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-warm)] transition-all duration-300"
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

          <div className="lg:col-span-7 rounded-3xl atmiya-card p-5 space-y-4">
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
