import type { ActiveGameId } from '../../types/companion';
import type { PlayMode } from './multiplayerTypes';

export type GameCategory =
  | 'all'
  | 'focus'
  | 'classic'
  | 'word-trivia'
  | 'arcade'
  | 'creative'
  | 'story';

export type GameDifficultyLabel = 'Easy' | 'Medium' | 'Adaptive';

export type GameAccentTone =
  | 'plum'
  | 'terracotta'
  | 'gold'
  | 'sage'
  | 'slate'
  | 'rose';

export interface GameRegistryEntry {
  id: ActiveGameId;
  title: string;
  tagline: string;
  description: string;
  category: Exclude<GameCategory, 'all'>;
  categoryLabel: string;
  difficulty: GameDifficultyLabel;
  modes: PlayMode[];
  modeLabel: string;
  estimatedMinutes: string;
  xpRange: string;
  supportsPause: boolean;
  controlsHint: string;
  rules: string[];
  accentTone: GameAccentTone;
  featured?: boolean;
  futureOnlineExtension?: boolean;
}

export const GAME_CATEGORIES: readonly { id: GameCategory; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'classic', label: 'Classic' },
  { id: 'focus', label: 'Focus' },
  { id: 'word-trivia', label: 'Word & Trivia' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'creative', label: 'Creative' },
  { id: 'story', label: 'Story' },
];

/**
 * Reusable registry containing strictly the 9 playable Play & Win games.
 * Kept free of React/image/Three.js imports so Node unit tests can inspect it safely.
 */
export const GAME_REGISTRY: readonly GameRegistryEntry[] = [
  {
    id: 'memory-match',
    title: 'Memory Match',
    tagline: 'Flip & pair symbols',
    description:
      'Flip two cards at a time to uncover matching pairs with fewer moves and faster recall.',
    category: 'focus',
    categoryLabel: 'Focus',
    difficulty: 'Adaptive',
    modes: ['solo'],
    modeLabel: 'Solo',
    estimatedMinutes: '2–4 min',
    xpRange: '20–35 XP',
    supportsPause: true,
    controlsHint: 'Click, tap, or press Enter on cards',
    rules: [
      'Choose Easy (4 pairs), Medium (6 pairs), or Hard (8 pairs).',
      'Flip two hidden cards each turn to look for a matching pair.',
      'Finish in fewer moves for a higher score and bonus XP.',
    ],
    accentTone: 'plum',
  },
  {
    id: 'guess-character',
    title: 'Guess the Character',
    tagline: 'Clues, silhouettes & mood',
    description:
      'Identify Ātmiya’s three real avatar styles from clues, silhouette portraits, and expression hints.',
    category: 'focus',
    categoryLabel: 'Focus',
    difficulty: 'Easy',
    modes: ['solo'],
    modeLabel: 'Solo',
    estimatedMinutes: '2–3 min',
    xpRange: '18–32 XP',
    supportsPause: false,
    controlsHint: 'Tap an answer or press keys 1–3',
    rules: [
      'Pick Silhouette, Clue Trail, or Mixed rounds across 6 prompts.',
      'Use an optional extra hint if you want a clearer clue before guessing.',
      'Score higher by answering accurately without using hints.',
    ],
    accentTone: 'rose',
  },
  {
    id: 'rock-paper-scissors',
    title: 'Rock Paper Scissors',
    tagline: 'Quick rounds vs. Ātmiya',
    description:
      'Challenge Ātmiya in a best-of-3 or best-of-5 match, or switch to pass-and-play for two players.',
    category: 'classic',
    categoryLabel: 'Classic',
    difficulty: 'Easy',
    modes: ['solo', 'local-2p'],
    modeLabel: 'Solo · Local 2P',
    estimatedMinutes: '1–2 min',
    xpRange: '15–28 XP',
    supportsPause: false,
    controlsHint: 'Tap a move or press R, P, S',
    rules: [
      'Rock beats Scissors, Scissors beats Paper, and Paper beats Rock.',
      'In Local 2-Player mode, Player 1 chooses secretly before passing the screen.',
      'First to win the target rounds takes the match.',
    ],
    accentTone: 'terracotta',
  },
  {
    id: 'word-quest',
    title: 'Word Quest',
    tagline: 'Scrambles & clever riddles',
    description:
      'Unscramble cozy vocabulary words or solve short riddles with progressive letter hints.',
    category: 'word-trivia',
    categoryLabel: 'Word & Trivia',
    difficulty: 'Adaptive',
    modes: ['solo'],
    modeLabel: 'Solo',
    estimatedMinutes: '3–5 min',
    xpRange: '20–36 XP',
    supportsPause: false,
    controlsHint: 'Type your answer and press Enter',
    rules: [
      'Choose Word Scrambles, Riddles, or a mixed 6-prompt journey.',
      'Reveal a hint anytime if you get stuck — clean solves earn bonus points.',
      'Build a streak of consecutive solves for higher scores.',
    ],
    accentTone: 'gold',
  },
  {
    id: 'tic-tac-toe',
    title: 'Tic-Tac-Toe',
    tagline: 'Classic strategy grid',
    description:
      'Play against Easy, Medium, or Unbeatable Ātmiya AI — or face a friend on the same device.',
    category: 'classic',
    categoryLabel: 'Classic',
    difficulty: 'Adaptive',
    modes: ['solo', 'local-2p'],
    modeLabel: 'Solo · Local 2P',
    estimatedMinutes: '1–3 min',
    xpRange: '14–30 XP',
    supportsPause: false,
    controlsHint: 'Tap a cell or press keys 1–9',
    rules: [
      'Take turns placing X and O on the 3×3 board.',
      'Line up three matching marks horizontally, vertically, or diagonally.',
      'Switch between Easy, Medium, Unbeatable AI, or Local 2-Player.',
    ],
    accentTone: 'slate',
  },
  {
    id: 'quiz-duel',
    title: 'Quiz Duel',
    tagline: 'Timed trivia & 2P turns',
    description:
      'Answer brisk trivia across science, math, culture, and nature solo or in alternating local duels.',
    category: 'word-trivia',
    categoryLabel: 'Word & Trivia',
    difficulty: 'Medium',
    modes: ['solo', 'local-2p'],
    modeLabel: 'Solo · Local 2P',
    estimatedMinutes: '2–4 min',
    xpRange: '20–38 XP',
    supportsPause: true,
    controlsHint: 'Tap an option or press 1–4',
    rules: [
      'Each question carries a calm 15-second countdown for extra points.',
      'In Local 2-Player mode, Player 1 and Player 2 alternate questions.',
      'Read concise explanations after each answer to learn something new.',
    ],
    accentTone: 'plum',
  },
  {
    id: 'star-catcher',
    title: 'Star Catcher',
    tagline: 'Reflex arcade catching',
    description:
      'Guide your lantern basket to catch falling stars and lotus sparks while dodging rain clouds.',
    category: 'arcade',
    categoryLabel: 'Arcade',
    difficulty: 'Medium',
    modes: ['solo'],
    modeLabel: 'Solo',
    estimatedMinutes: '1–2 min',
    xpRange: '18–35 XP',
    supportsPause: true,
    controlsHint: 'Arrow / A–D keys, drag, or touch',
    rules: [
      'Catch gold stars (+10) and lotus sparks (+25) to build your combo.',
      'Avoid dark rain clouds — hitting one costs a heart.',
      'Survive until the timer ends or keep catching for a new best score.',
    ],
    accentTone: 'gold',
    featured: true,
  },
  {
    id: 'draw-guess',
    title: 'Draw & Guess',
    tagline: 'Sketch pad & local guessing',
    description:
      'Draw on a smooth canvas and play local pass-and-guess rounds with a friend. Ready for future online rooms.',
    category: 'creative',
    categoryLabel: 'Creative',
    difficulty: 'Easy',
    modes: ['solo', 'local-2p'],
    modeLabel: 'Solo · Local 2P',
    estimatedMinutes: '3–5 min',
    xpRange: '16–30 XP',
    supportsPause: false,
    controlsHint: 'Draw with mouse, stylus, or finger',
    rules: [
      'Local 2-Player: one player draws a secret prompt while the other looks away, then guesses.',
      'Solo Sketch: practice drawing cozy prompts before revealing a self-check score.',
      'Online rooms are not enabled yet on this server; local play works offline.',
    ],
    accentTone: 'sage',
    futureOnlineExtension: true,
  },
  {
    id: 'companion-quest',
    title: 'Companion Quest',
    tagline: 'Short branching stories',
    description:
      'Step into three short interactive adventures with Ātmiya where every choice shapes the ending.',
    category: 'story',
    categoryLabel: 'Story',
    difficulty: 'Easy',
    modes: ['solo'],
    modeLabel: 'Solo',
    estimatedMinutes: '2–3 min',
    xpRange: '22–36 XP',
    supportsPause: false,
    controlsHint: 'Choose a story path with click or tap',
    rules: [
      'Pick one of three short slice-of-life adventures with Ātmiya.',
      'Your decisions shift Warmth and Curiosity scores along the way.',
      'Replay stories to discover alternate endings.',
    ],
    accentTone: 'rose',
  },
];

export function getGameById(id: string | null | undefined): GameRegistryEntry | null {
  if (!id) return null;
  return GAME_REGISTRY.find((g) => g.id === id) ?? null;
}

export function getDailyFeaturedGame(dateKey?: string): GameRegistryEntry {
  const key =
    dateKey ||
    new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return GAME_REGISTRY[hash % GAME_REGISTRY.length];
}

export function filterGames(
  category: GameCategory,
  searchQuery: string
): GameRegistryEntry[] {
  const normalized = searchQuery.trim().toLowerCase();
  return GAME_REGISTRY.filter((game) => {
    const matchesCategory = category === 'all' || game.category === category;
    if (!matchesCategory) return false;
    if (!normalized) return true;
    const haystack = `${game.title} ${game.tagline} ${game.description} ${game.categoryLabel} ${game.modeLabel} ${game.difficulty}`.toLowerCase();
    return haystack.includes(normalized);
  });
}
