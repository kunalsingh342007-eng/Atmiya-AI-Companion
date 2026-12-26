import { AVATAR_CHARACTERS, type AvatarCharacterId } from '../Avatar/characterRegistry';
import type { AvatarEmotion } from '../../types/companion';

/* ============================================================================
 * Shared Helpers
 * ============================================================================ */

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ============================================================================
 * 1. Memory Match
 * ============================================================================ */

export type MemoryDifficulty = 'easy' | 'medium' | 'hard';

export const MEMORY_DIFFICULTIES: Record<
  MemoryDifficulty,
  { label: string; pairs: number; baseScore: number; xpReward: number; gridClass: string }
> = {
  easy: {
    label: 'Easy (4 pairs)',
    pairs: 4,
    baseScore: 110,
    xpReward: 20,
    gridClass: 'grid-cols-2 sm:grid-cols-4',
  },
  medium: {
    label: 'Medium (6 pairs)',
    pairs: 6,
    baseScore: 150,
    xpReward: 25,
    gridClass: 'grid-cols-3 sm:grid-cols-4',
  },
  hard: {
    label: 'Hard (8 pairs)',
    pairs: 8,
    baseScore: 200,
    xpReward: 35,
    gridClass: 'grid-cols-4',
  },
};

export interface MemorySymbolDef {
  pairId: string;
  label: string;
  accentClass: string;
}

export const MEMORY_SYMBOLS: readonly MemorySymbolDef[] = [
  {
    pairId: 'lotus',
    label: 'Lotus',
    accentClass:
      'text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-400/50 bg-rose-50 dark:bg-rose-950/60',
  },
  {
    pairId: 'sun',
    label: 'Sunrise',
    accentClass:
      'text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-400/50 bg-amber-50 dark:bg-amber-950/60',
  },
  {
    pairId: 'moon',
    label: 'Crescent',
    accentClass:
      'text-indigo-800 dark:text-indigo-200 border-indigo-300 dark:border-indigo-400/50 bg-indigo-50 dark:bg-indigo-950/60',
  },
  {
    pairId: 'chai',
    label: 'Chai',
    accentClass:
      'text-orange-800 dark:text-orange-200 border-orange-300 dark:border-orange-400/50 bg-orange-50 dark:bg-orange-950/60',
  },
  {
    pairId: 'star',
    label: 'Spark',
    accentClass:
      'text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-400/50 bg-sky-50 dark:bg-sky-950/60',
  },
  {
    pairId: 'compass',
    label: 'Compass',
    accentClass:
      'text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-400/50 bg-emerald-50 dark:bg-emerald-950/60',
  },
  {
    pairId: 'book',
    label: 'Journal',
    accentClass:
      'text-[#6e3549] dark:text-[#f0d3de] border-[#c9a1b1] dark:border-[#b86c86]/50 bg-[#f6edf0] dark:bg-[#2d1e25]/70',
  },
  {
    pairId: 'music',
    label: 'Melody',
    accentClass:
      'text-teal-800 dark:text-teal-200 border-teal-300 dark:border-teal-400/50 bg-teal-50 dark:bg-teal-950/60',
  },
];

export interface MemoryCardItem extends MemorySymbolDef {
  uid: number;
}

export function createMemoryDeck(
  difficulty: MemoryDifficulty,
  rng: () => number = Math.random
): MemoryCardItem[] {
  const count = MEMORY_DIFFICULTIES[difficulty].pairs;
  const selected = MEMORY_SYMBOLS.slice(0, count);
  const deck: MemoryCardItem[] = [];
  let uid = 0;
  for (const sym of selected) {
    deck.push({ uid: uid++, ...sym });
    deck.push({ uid: uid++, ...sym });
  }
  return shuffleArray(deck, rng);
}

export function calculateMemoryScore(
  difficulty: MemoryDifficulty,
  moves: number,
  elapsedSeconds: number
): number {
  const cfg = MEMORY_DIFFICULTIES[difficulty];
  return Math.max(40, cfg.baseScore - moves * 4 - Math.floor(elapsedSeconds / 3));
}

/* ============================================================================
 * 2. Guess the Character
 * ============================================================================ */

export type CharacterGuessMode = 'silhouette' | 'clues' | 'mixed';

export interface CharacterGuessQuestion {
  id: string;
  targetId: AvatarCharacterId;
  promptKind: 'silhouette' | 'clue' | 'expression';
  promptText: string;
  hintText: string;
  expressionLabel?: string;
  options: { id: AvatarCharacterId; name: string; shortName: string }[];
}

interface CharacterClueSeed {
  id: AvatarCharacterId;
  clue: string;
  hint: string;
  expressionLabel: string;
  expressionClue: string;
}

const CHARACTER_CLUE_SEEDS: readonly CharacterClueSeed[] = [
  {
    id: 'atmiya-original',
    clue: 'Warm chestnut hair paired with a soft cream knit hoodie and amber-hazel eyes.',
    hint: 'This is the classic 1.56 m companion silhouette with a cream top.',
    expressionLabel: 'Warm Welcome',
    expressionClue: 'Which companion wears the softest everyday cream palette for calm chats?',
  },
  {
    id: 'atmiya-b',
    clue: 'Long flowing plum-violet hair with golden-hazel eyes and a dusty rose & slate outfit.',
    hint: 'This character has the longest hair volume (58 secondary bones) and violet-plum tones.',
    expressionLabel: 'Evening Grace',
    expressionClue: 'Which companion brings the evening-toned plum hair and slate-lavender style?',
  },
  {
    id: 'atmiya-c',
    clue: 'Dark espresso hair, crimson-brown eyes, and a clean light-gray hoodie over charcoal.',
    hint: 'This is the tallest companion figure at 1.77 m with wider shoulders.',
    expressionLabel: 'Poised Focus',
    expressionClue: 'Which companion sports the minimalist light-gray hoodie and tallest stance?',
  },
];

export function buildCharacterGuessRound(
  mode: CharacterGuessMode,
  rng: () => number = Math.random
): CharacterGuessQuestion[] {
  const options = AVATAR_CHARACTERS.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
  }));

  const seeds = shuffleArray(CHARACTER_CLUE_SEEDS, rng);
  const questions: CharacterGuessQuestion[] = [];

  seeds.forEach((seed, idx) => {
    if (mode === 'silhouette' || (mode === 'mixed' && idx === 0)) {
      questions.push({
        id: `sil_${seed.id}_${idx}`,
        targetId: seed.id,
        promptKind: 'silhouette',
        promptText: 'Look closely at the silhouette contour. Which Ātmiya character is this?',
        hintText: seed.hint,
        options: shuffleArray(options, rng),
      });
    }
    if (mode === 'clues' || (mode === 'mixed' && idx === 1)) {
      questions.push({
        id: `clue_${seed.id}_${idx}`,
        targetId: seed.id,
        promptKind: 'clue',
        promptText: seed.clue,
        hintText: seed.hint,
        options: shuffleArray(options, rng),
      });
    }
    if (mode === 'mixed' && idx === 2) {
      questions.push({
        id: `expr_${seed.id}_${idx}`,
        targetId: seed.id,
        promptKind: 'expression',
        promptText: seed.expressionClue,
        hintText: seed.hint,
        expressionLabel: seed.expressionLabel,
        options: shuffleArray(options, rng),
      });
    }
  });

  // Pad to 6 questions cleanly for silhouette / clues modes
  if (questions.length < 6) {
    const extraSeeds = shuffleArray(CHARACTER_CLUE_SEEDS, rng);
    for (const seed of extraSeeds) {
      if (questions.length >= 6) break;
      const isSilhouette = mode === 'silhouette' || (mode === 'mixed' && questions.length % 2 === 0);
      questions.push({
        id: `extra_${seed.id}_${questions.length}`,
        targetId: seed.id,
        promptKind: isSilhouette ? 'silhouette' : 'expression',
        promptText: isSilhouette
          ? 'Which character matches this dimmed portrait silhouette?'
          : seed.expressionClue,
        hintText: seed.hint,
        expressionLabel: isSilhouette ? undefined : seed.expressionLabel,
        options: shuffleArray(options, rng),
      });
    }
  }

  return shuffleArray(questions, rng).slice(0, 6);
}

/* ============================================================================
 * 3. Rock Paper Scissors
 * ============================================================================ */

export type RpsMove = 'rock' | 'paper' | 'scissors';
export type RpsRoundOutcome = 'p1' | 'p2' | 'draw';

export const RPS_MOVES: readonly { id: RpsMove; label: string; beats: RpsMove }[] = [
  { id: 'rock', label: 'Rock', beats: 'scissors' },
  { id: 'paper', label: 'Paper', beats: 'rock' },
  { id: 'scissors', label: 'Scissors', beats: 'paper' },
];

export function evaluateRpsRound(p1: RpsMove, p2: RpsMove): RpsRoundOutcome {
  if (p1 === p2) return 'draw';
  const def = RPS_MOVES.find((m) => m.id === p1);
  return def && def.beats === p2 ? 'p1' : 'p2';
}

export function pickCompanionRpsMove(
  playerHistory: readonly RpsMove[],
  rng: () => number = Math.random
): RpsMove {
  const moves: RpsMove[] = ['rock', 'paper', 'scissors'];
  // Gentle 35% chance to softly counter the player's most repeated move
  if (playerHistory.length >= 2 && rng() < 0.35) {
    const counts: Record<RpsMove, number> = { rock: 0, paper: 0, scissors: 0 };
    for (const m of playerHistory) counts[m] += 1;
    let frequent: RpsMove = 'rock';
    if (counts.paper > counts[frequent]) frequent = 'paper';
    if (counts.scissors > counts[frequent]) frequent = 'scissors';
    const counter = RPS_MOVES.find((m) => m.beats === frequent)?.id;
    if (counter) return counter;
  }
  return moves[Math.floor(rng() * moves.length)];
}

/* ============================================================================
 * 4. Word Quest (Scrambles & Riddles)
 * ============================================================================ */

export type WordQuestMode = 'scramble' | 'riddle' | 'mixed';

export interface WordQuestItem {
  id: string;
  kind: 'scramble' | 'riddle';
  category: string;
  answer: string;
  clue: string;
  hint: string;
}

export const WORD_QUEST_BANK: readonly WordQuestItem[] = [
  {
    id: 'w1',
    kind: 'scramble',
    category: 'Cozy Life',
    answer: 'LANTERN',
    clue: 'A warm glowing light carried at dusk.',
    hint: 'Starts with L and ends with N (7 letters).',
  },
  {
    id: 'w2',
    kind: 'scramble',
    category: 'Nature',
    answer: 'BLOSSOM',
    clue: 'A delicate spring flower opening on a branch.',
    hint: 'Starts with B and has a double S.',
  },
  {
    id: 'w3',
    kind: 'scramble',
    category: 'Mindfulness',
    answer: 'SERENE',
    clue: 'Calm, peaceful, and untroubled.',
    hint: 'Starts with S and rhymes with green.',
  },
  {
    id: 'w4',
    kind: 'scramble',
    category: 'Companion',
    answer: 'HARMONY',
    clue: 'Pleasing balance of notes, colors, or hearts.',
    hint: 'Starts with H and ends with Y (7 letters).',
  },
  {
    id: 'w5',
    kind: 'scramble',
    category: 'Space',
    answer: 'ORBIT',
    clue: 'The curved path a planet takes around a star.',
    hint: 'Five letters starting with O.',
  },
  {
    id: 'w6',
    kind: 'scramble',
    category: 'Study',
    answer: 'JOURNAL',
    clue: 'A notebook kept for daily thoughts and sketches.',
    hint: 'Seven letters starting with J.',
  },
  {
    id: 'r1',
    kind: 'riddle',
    category: 'Riddle',
    answer: 'ECHO',
    clue: 'I speak without a mouth and hear without ears. I have no body, yet I come alive with wind.',
    hint: 'Four letters — you hear it bounce back in a canyon.',
  },
  {
    id: 'r2',
    kind: 'riddle',
    category: 'Riddle',
    answer: 'CLOCK',
    clue: 'I have hands that never wave, and a face that never smiles, yet I guide every hour of your day.',
    hint: 'Five letters — hangs on a wall or rests on a desk.',
  },
  {
    id: 'r3',
    kind: 'riddle',
    category: 'Riddle',
    answer: 'CANDLE',
    clue: 'I am tall when I am young, and short when I am old. A warm flame keeps me company.',
    hint: 'Six letters made of wax with a wick.',
  },
  {
    id: 'r4',
    kind: 'riddle',
    category: 'Riddle',
    answer: 'MAP',
    clue: 'I have cities with no houses, rivers with no water, and roads with no cars.',
    hint: 'Three letters that help travelers find their way.',
  },
  {
    id: 'r5',
    kind: 'riddle',
    category: 'Riddle',
    answer: 'SHADOW',
    clue: 'I follow you in the sunlight and vanish when the room turns dark.',
    hint: 'Six letters starting with S.',
  },
  {
    id: 'r6',
    kind: 'riddle',
    category: 'Riddle',
    answer: 'KEYBOARD',
    clue: 'I have many keys, yet I cannot open a single lock.',
    hint: 'Eight letters sitting beneath your fingertips when you type.',
  },
];

export function scrambleWord(word: string, rng: () => number = Math.random): string {
  const upper = word.trim().toUpperCase();
  if (upper.length <= 2) return upper;
  let candidate = upper;
  for (let attempt = 0; attempt < 8; attempt++) {
    candidate = shuffleArray(upper.split(''), rng).join('');
    if (candidate !== upper) return candidate;
  }
  return upper.slice(1) + upper[0];
}

export function normalizeWordGuess(guess: string): string {
  return guess.trim().toUpperCase().replace(/[^A-Z]/g, '');
}

export function isWordQuestAnswerCorrect(guess: string, answer: string): boolean {
  const cleanGuess = normalizeWordGuess(guess);
  const cleanAnswer = normalizeWordGuess(answer);
  return cleanGuess.length > 0 && cleanGuess === cleanAnswer;
}

export function pickWordQuestRound(
  mode: WordQuestMode,
  count = 6,
  rng: () => number = Math.random
): Array<WordQuestItem & { scrambled?: string }> {
  const pool =
    mode === 'mixed'
      ? [...WORD_QUEST_BANK]
      : WORD_QUEST_BANK.filter((item) => item.kind === mode);
  return shuffleArray(pool, rng)
    .slice(0, count)
    .map((item) => ({
      ...item,
      scrambled: item.kind === 'scramble' ? scrambleWord(item.answer, rng) : undefined,
    }));
}

/* ============================================================================
 * 5. Tic-Tac-Toe
 * ============================================================================ */

export type TttMark = 'X' | 'O';
export type TttBoard = (TttMark | null)[];
export type TttDifficulty = 'easy' | 'medium' | 'unbeatable';
export type TttWinner = { winner: TttMark; line: [number, number, number] } | null;

export const TTT_WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function detectTttWinner(board: readonly (TttMark | null)[]): TttWinner {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return { winner: mark, line };
    }
  }
  return null;
}

export function isTttDraw(board: readonly (TttMark | null)[]): boolean {
  return !detectTttWinner(board) && board.every((cell) => cell !== null);
}

function getAvailableMoves(board: readonly (TttMark | null)[]): number[] {
  const moves: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) moves.push(i);
  }
  return moves;
}

function minimax(
  board: (TttMark | null)[],
  isMaximizing: boolean,
  aiMark: TttMark,
  humanMark: TttMark,
  depth: number
): number {
  const win = detectTttWinner(board);
  if (win) {
    return win.winner === aiMark ? 10 - depth : depth - 10;
  }
  if (board.every((cell) => cell !== null)) {
    return 0;
  }

  const moves = getAvailableMoves(board);
  if (isMaximizing) {
    let best = -Infinity;
    for (const m of moves) {
      board[m] = aiMark;
      best = Math.max(best, minimax(board, false, aiMark, humanMark, depth + 1));
      board[m] = null;
    }
    return best;
  }

  let best = Infinity;
  for (const m of moves) {
    board[m] = humanMark;
    best = Math.min(best, minimax(board, true, aiMark, humanMark, depth + 1));
    board[m] = null;
  }
  return best;
}

export function chooseTttAiMove(
  board: readonly (TttMark | null)[],
  difficulty: TttDifficulty,
  aiMark: TttMark = 'O',
  rng: () => number = Math.random
): number | null {
  const moves = getAvailableMoves(board);
  if (moves.length === 0) return null;
  const humanMark: TttMark = aiMark === 'O' ? 'X' : 'O';

  if (difficulty === 'easy') {
    return moves[Math.floor(rng() * moves.length)];
  }

  if (difficulty === 'medium') {
    // Win if possible
    for (const m of moves) {
      const next = [...board];
      next[m] = aiMark;
      if (detectTttWinner(next)?.winner === aiMark) return m;
    }
    // Block human win
    for (const m of moves) {
      const next = [...board];
      next[m] = humanMark;
      if (detectTttWinner(next)?.winner === humanMark) return m;
    }
    // Take center or random
    if (board[4] === null && rng() < 0.7) return 4;
    return moves[Math.floor(rng() * moves.length)];
  }

  // Unbeatable minimax
  let bestScore = -Infinity;
  let bestMove = moves[0];
  const copy = [...board];
  for (const m of moves) {
    copy[m] = aiMark;
    const score = minimax(copy, false, aiMark, humanMark, 0);
    copy[m] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }
  return bestMove;
}

/* ============================================================================
 * 6. Quiz Duel
 * ============================================================================ */

export interface TriviaQuestion {
  id: string;
  category: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  fact: string;
}

export const QUIZ_DUEL_BANK: readonly TriviaQuestion[] = [
  {
    id: 'm1',
    category: 'Math',
    prompt: 'What is 18 × 12 − 16?',
    options: ['196', '200', '204', '216'],
    correctIndex: 1,
    fact: '18 × 12 = 216, and 216 − 16 = 200.',
  },
  {
    id: 'm2',
    category: 'Math',
    prompt: 'A train travels at 72 km/h. How far does it travel in 25 minutes?',
    options: ['24 km', '28 km', '30 km', '36 km'],
    correctIndex: 2,
    fact: 'At 72 km/h (1.2 km per minute), 25 minutes equals 30 km.',
  },
  {
    id: 'm3',
    category: 'Math',
    prompt: 'What is the next number in the sequence: 3, 6, 12, 24, ___?',
    options: ['36', '42', '48', '54'],
    correctIndex: 2,
    fact: 'Each term doubles the previous number (24 × 2 = 48).',
  },
  {
    id: 'm4',
    category: 'Math',
    prompt: 'If a square has a perimeter of 52 cm, what is its area?',
    options: ['144 cm²', '169 cm²', '196 cm²', '225 cm²'],
    correctIndex: 1,
    fact: 'Each side is 13 cm, so area = 13 × 13 = 169 cm².',
  },
  {
    id: 's1',
    category: 'Science',
    prompt: 'Which planet in our solar system is famous for its bright icy ring system?',
    options: ['Mars', 'Saturn', 'Venus', 'Mercury'],
    correctIndex: 1,
    fact: 'Saturn’s rings are composed mostly of water ice and rocky particles.',
  },
  {
    id: 's2',
    category: 'Science',
    prompt: 'Which gas makes up roughly 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
    correctIndex: 2,
    fact: 'Earth’s atmosphere is about 78% nitrogen and 21% oxygen.',
  },
  {
    id: 's3',
    category: 'Science',
    prompt: 'What is the chemical symbol for Gold?',
    options: ['Ag', 'Gd', 'Au', 'Go'],
    correctIndex: 2,
    fact: 'Au comes from the Latin word aurum, meaning shining dawn.',
  },
  {
    id: 's4',
    category: 'Science',
    prompt: 'Which organ in the human body uses about 20% of the body’s energy?',
    options: ['Lungs', 'Brain', 'Heart', 'Liver'],
    correctIndex: 1,
    fact: 'Even at rest, the brain stays remarkably active and energy-hungry.',
  },
  {
    id: 'c1',
    category: 'Culture',
    prompt: 'Which country is the traditional home of origami, the art of paper folding?',
    options: ['China', 'Korea', 'Japan', 'Thailand'],
    correctIndex: 2,
    fact: 'Origami combines ori (folding) and kami (paper) in Japanese.',
  },
  {
    id: 'c2',
    category: 'Culture',
    prompt: 'What does the Sanskrit word “Ātmiya” loosely express?',
    options: ['Distant & cold', 'Close, warm & soulful', 'Loud & fierce', 'Fast & fleeting'],
    correctIndex: 1,
    fact: 'Ātmiya evokes heartfelt closeness, warmth, and kinship.',
  },
  {
    id: 'c3',
    category: 'Geography',
    prompt: 'Which ocean is the largest and deepest on Earth?',
    options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'],
    correctIndex: 3,
    fact: 'The Pacific Ocean covers nearly a third of Earth’s surface.',
  },
  {
    id: 'c4',
    category: 'Nature',
    prompt: 'How many legs does a butterfly have?',
    options: ['Four', 'Six', 'Eight', 'Ten'],
    correctIndex: 1,
    fact: 'Like all insects, butterflies have six legs.',
  },
  {
    id: 'c5',
    category: 'Art',
    prompt: 'Which painter created “The Starry Night” in 1889?',
    options: ['Claude Monet', 'Vincent van Gogh', 'Pablo Picasso', 'Edvard Munch'],
    correctIndex: 1,
    fact: 'Van Gogh painted the swirling night sky from Saint-Rémy-de-Provence.',
  },
  {
    id: 'c6',
    category: 'Math',
    prompt: 'What mathematical constant is the ratio of circumference to diameter?',
    options: ['Euler’s e', 'Golden Ratio φ', 'Pi (π)', 'Tau (τ)'],
    correctIndex: 2,
    fact: 'Pi (π ≈ 3.14159) stays constant for every circle of any size.',
  },
];

export function pickQuizDuelRound(
  questionCount: number,
  rng: () => number = Math.random
): TriviaQuestion[] {
  return shuffleArray(QUIZ_DUEL_BANK, rng).slice(0, questionCount);
}

export function calculateQuizAnswerPoints(isCorrect: boolean, secondsLeft: number): number {
  if (!isCorrect) return 0;
  return 100 + Math.max(0, Math.round(secondsLeft * 6));
}

/* ============================================================================
 * 7. Star Catcher (Constants & Pure Collision Helpers)
 * ============================================================================ */

export type StarItemKind = 'star' | 'lotus' | 'cloud';

export interface FallingItem {
  id: number;
  kind: StarItemKind;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  speed: number;
  radius: number;
}

export const STAR_CATCHER_CONFIG = {
  durationSec: 45,
  initialLives: 3,
  basketWidth: 0.17,
  basketHeight: 0.055,
  basketY: 0.89,
  starPoints: 10,
  lotusPoints: 25,
};

export function checkBasketCatch(
  item: Pick<FallingItem, 'x' | 'y' | 'radius'>,
  basketCenterX: number,
  basketWidth = STAR_CATCHER_CONFIG.basketWidth,
  basketY = STAR_CATCHER_CONFIG.basketY
): boolean {
  const halfW = basketWidth / 2 + item.radius * 0.7;
  const withinX = Math.abs(item.x - basketCenterX) <= halfW;
  const withinY = item.y + item.radius >= basketY - 0.03 && item.y - item.radius <= basketY + 0.04;
  return withinX && withinY;
}

/* ============================================================================
 * 8. Draw & Guess
 * ============================================================================ */

export interface DrawPrompt {
  word: string;
  category: string;
  difficulty: 'Easy' | 'Medium';
}

export const DRAW_GUESS_PROMPTS: readonly DrawPrompt[] = [
  { word: 'Lantern', category: 'Cozy', difficulty: 'Easy' },
  { word: 'Lotus', category: 'Nature', difficulty: 'Easy' },
  { word: 'Teacup', category: 'Cozy', difficulty: 'Easy' },
  { word: 'Crescent Moon', category: 'Sky', difficulty: 'Easy' },
  { word: 'Umbrella', category: 'Everyday', difficulty: 'Easy' },
  { word: 'Paper Plane', category: 'Fun', difficulty: 'Easy' },
  { word: 'Headphones', category: 'Studio', difficulty: 'Easy' },
  { word: 'Bookshelf', category: 'Study', difficulty: 'Medium' },
  { word: 'Campfire', category: 'Nature', difficulty: 'Medium' },
  { word: 'Lighthouse', category: 'Places', difficulty: 'Medium' },
  { word: 'Butterfly', category: 'Nature', difficulty: 'Medium' },
  { word: 'Telescope', category: 'Space', difficulty: 'Medium' },
];

export function maskDrawPrompt(word: string, revealFirstLetter = false): string {
  return word
    .split('')
    .map((ch, idx) => {
      if (ch === ' ') return '   ';
      if (revealFirstLetter && idx === 0) return ch.toUpperCase();
      return '_';
    })
    .join(' ');
}

export function isDrawGuessCorrect(guess: string, targetWord: string): boolean {
  const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const g = norm(guess);
  const t = norm(targetWord);
  if (!g || !t) return false;
  return g === t;
}

/* ============================================================================
 * 9. Companion Quest (Branching Interactive Adventures)
 * ============================================================================ */

export interface QuestChoice {
  label: string;
  response: string;
  nextNodeId: string;
  warmthDelta: number;
  curiosityDelta: number;
  emotion: AvatarEmotion;
}

export interface QuestNode {
  id: string;
  sceneTitle: string;
  text: string;
  emotion: AvatarEmotion;
  choices?: QuestChoice[];
  endingTitle?: string;
  endingSummary?: string;
}

export interface CompanionStory {
  id: string;
  title: string;
  subtitle: string;
  duration: string;
  startNodeId: string;
  nodes: Record<string, QuestNode>;
}

export const COMPANION_STORIES: readonly CompanionStory[] = [
  {
    id: 'rooftop-chai',
    title: 'Moonlit Rooftop Chai',
    subtitle: 'A quiet terrace breeze above the city lights',
    duration: '2 min',
    startNodeId: 'start',
    nodes: {
      start: {
        id: 'start',
        sceneTitle: 'Golden Dusk',
        text: 'Ātmiya sets two clay cups of cardamom chai on the low terrace wall. Distant streetlights flicker on below a lavender sky. “Before the evening slips away, what should we do first?”',
        emotion: 'smile',
        choices: [
          {
            label: 'Watch the first stars appear',
            response: 'You both lean back in quiet awe as Orion begins to emerge.',
            nextNodeId: 'stars',
            warmthDelta: 15,
            curiosityDelta: 25,
            emotion: 'curious',
          },
          {
            label: 'Share a favorite memory from the week',
            response: 'Ātmiya listens closely, smiling warmly at the small moments.',
            nextNodeId: 'stories',
            warmthDelta: 25,
            curiosityDelta: 10,
            emotion: 'happy',
          },
        ],
      },
      stars: {
        id: 'stars',
        sceneTitle: 'Constellation Sketch',
        text: 'A soft breeze rattles the potted jasmine. Ātmiya points upward toward a faint shooting trail. “If you could name a brand-new constellation tonight, what shape would it be?”',
        emotion: 'curious',
        choices: [
          {
            label: 'A tiny lantern lighting the way',
            response: '“The Lantern,” Ātmiya repeats softly. “I like a guide that glows gently.”',
            nextNodeId: 'end-lantern',
            warmthDelta: 25,
            curiosityDelta: 15,
            emotion: 'encouraging',
          },
          {
            label: 'An open notebook waiting for ideas',
            response: '“A constellation for dreamers,” she laughs. “Always room for one more page.”',
            nextNodeId: 'end-notebook',
            warmthDelta: 15,
            curiosityDelta: 25,
            emotion: 'excited',
          },
        ],
      },
      stories: {
        id: 'stories',
        sceneTitle: 'Warm Reflections',
        text: 'Your cups cool to the perfect sip. “It’s funny how the smallest kindnesses stay with us longest,” Ātmiya says. “Want to keep this calm mood going or try something spontaneous?”',
        emotion: 'calm',
        choices: [
          {
            label: 'Write a quick gratitude note',
            response: 'You jot down three tiny wins on a folded napkin and tuck it inside a book.',
            nextNodeId: 'end-lantern',
            warmthDelta: 30,
            curiosityDelta: 10,
            emotion: 'empathetic',
          },
          {
            label: 'Hum a tune and make up lyrics',
            response: 'A clumsy chorus turns into genuine laughter under the string lights.',
            nextNodeId: 'end-notebook',
            warmthDelta: 20,
            curiosityDelta: 20,
            emotion: 'laughing',
          },
        ],
      },
      'end-lantern': {
        id: 'end-lantern',
        sceneTitle: 'Ending · Lantern Glow',
        text: 'The city hum softens to a peaceful murmur. You head back indoors feeling steadier, lighter, and quietly glad you paused to share the evening.',
        emotion: 'calm',
        endingTitle: 'Lantern Glow Ending',
        endingSummary: 'You chose stillness, warmth, and small mindful moments together.',
      },
      'end-notebook': {
        id: 'end-notebook',
        sceneTitle: 'Ending · Starlight Spark',
        text: 'You leave the rooftop buzzing with fresh curiosity — a notebook pocket full of tiny sketches, playful melodies, and ideas for tomorrow.',
        emotion: 'happy',
        endingTitle: 'Starlight Spark Ending',
        endingSummary: 'You turned a quiet evening into a burst of shared imagination.',
      },
    },
  },
  {
    id: 'library-note',
    title: 'The Lost Library Note',
    subtitle: 'A folded bookmark hidden in an old atlas',
    duration: '2–3 min',
    startNodeId: 'start',
    nodes: {
      start: {
        id: 'start',
        sceneTitle: 'Dusty Sunbeams',
        text: 'Inside the sunlit library, a cream envelope slips from a vintage astronomy atlas. Written across the front: “For the curious reader who checks shelf four.”',
        emotion: 'surprised',
        choices: [
          {
            label: 'Check shelf four right away',
            response: 'Between two botanical guides sits a tiny brass bookmark.',
            nextNodeId: 'shelf',
            warmthDelta: 10,
            curiosityDelta: 30,
            emotion: 'excited',
          },
          {
            label: 'Read the riddle inside the envelope first',
            response: 'Ātmiya traces the ink with her fingertip and grins at the neat handwriting.',
            nextNodeId: 'riddle',
            warmthDelta: 20,
            curiosityDelta: 20,
            emotion: 'thinking',
          },
        ],
      },
      shelf: {
        id: 'shelf',
        sceneTitle: 'The Brass Bookmark',
        text: 'The bookmark has a tiny crescent moon cutout and a second line: “Leave a kind note for the next reader, or keep the mystery going with a clue.”',
        emotion: 'curious',
        choices: [
          {
            label: 'Write an encouraging note for the next reader',
            response: 'You slip a warm wish into the atlas right where you found it.',
            nextNodeId: 'end-keeper',
            warmthDelta: 30,
            curiosityDelta: 15,
            emotion: 'encouraging',
          },
          {
            label: 'Add a playful rhyming clue',
            response: 'Ātmiya helps polish the rhyme until it sounds just right.',
            nextNodeId: 'end-riddler',
            warmthDelta: 15,
            curiosityDelta: 30,
            emotion: 'winking',
          },
        ],
      },
      riddle: {
        id: 'riddle',
        sceneTitle: 'Ink & Whisper',
        text: '“Where quiet hours turn pages slow, look toward the window where ferns grow.” Beside the sunlit fern sits a guestbook full of tiny doodles from past visitors.',
        emotion: 'happy',
        choices: [
          {
            label: 'Sign your name and wish everyone a calm week',
            response: 'Your message sits happily beside notes from years of daydreamers.',
            nextNodeId: 'end-keeper',
            warmthDelta: 28,
            curiosityDelta: 14,
            emotion: 'smile',
          },
          {
            label: 'Draw a tiny star map in the margin',
            response: 'Ātmiya dots in the brightest star right beside yours.',
            nextNodeId: 'end-riddler',
            warmthDelta: 18,
            curiosityDelta: 28,
            emotion: 'happy',
          },
        ],
      },
      'end-keeper': {
        id: 'end-keeper',
        sceneTitle: 'Ending · Keeper of Warm Notes',
        text: 'You close the atlas gently, knowing some future reader on a rainy afternoon will smile at the little spark of kindness you left behind.',
        emotion: 'empathetic',
        endingTitle: 'Keeper of Warm Notes',
        endingSummary: 'You added a gentle chapter to the library’s secret tradition.',
      },
      'end-riddler': {
        id: 'end-riddler',
        sceneTitle: 'Ending · Archive Explorer',
        text: 'With ink smudges and big grins, you pass the playful mystery forward — turning an ordinary afternoon into a tiny treasure hunt.',
        emotion: 'excited',
        endingTitle: 'Archive Explorer',
        endingSummary: 'Your clue ensures the library mystery stays alive for the next curious mind.',
      },
    },
  },
  {
    id: 'garden-sketch',
    title: 'Morning Garden Sketch',
    subtitle: 'Watercolors, sparrows & a gentle start',
    duration: '2 min',
    startNodeId: 'start',
    nodes: {
      start: {
        id: 'start',
        sceneTitle: 'Dew on the Marigolds',
        text: 'Soft morning light filters through the veranda lattice. Ātmiya opens a pocket watercolor tin. “We have twenty quiet minutes — what should we paint first?”',
        emotion: 'smile',
        choices: [
          {
            label: 'The sunlit marigold beds',
            response: 'Warm amber and saffron bloom softly across the textured paper.',
            nextNodeId: 'marigold',
            warmthDelta: 20,
            curiosityDelta: 15,
            emotion: 'happy',
          },
          {
            label: 'The curious sparrow on the railing',
            response: 'The sparrow tilts its head right as your brush touches the page.',
            nextNodeId: 'sparrow',
            warmthDelta: 15,
            curiosityDelta: 25,
            emotion: 'curious',
          },
        ],
      },
      marigold: {
        id: 'marigold',
        sceneTitle: 'Warm Wash',
        text: 'A tiny drop of water spreads past the petal edge into a dreamy glow. “Look at that happy accident,” Ātmiya says. “Keep it imperfect or add crisp ink lines?”',
        emotion: 'calm',
        choices: [
          {
            label: 'Let the soft watercolor bloom naturally',
            response: 'The painting breathes with easy, unhurried warmth.',
            nextNodeId: 'end-soft',
            warmthDelta: 25,
            curiosityDelta: 15,
            emotion: 'calm',
          },
          {
            label: 'Outline the petals with playful ink',
            response: 'The contrast makes the whole sketch pop like a storybook page.',
            nextNodeId: 'end-story',
            warmthDelta: 15,
            curiosityDelta: 25,
            emotion: 'excited',
          },
        ],
      },
      sparrow: {
        id: 'sparrow',
        sceneTitle: 'Wingbeat Moment',
        text: 'Before the sparrow hops away, you capture its tiny silhouette mid-chirp. Ātmiya holds up her cup in a quiet toast. “One last touch for the corner?”',
        emotion: 'laughing',
        choices: [
          {
            label: 'Add a quiet morning date & motto',
            response: '“Begin gently” sits cleanly in the corner beneath the tiny bird.',
            nextNodeId: 'end-soft',
            warmthDelta: 28,
            curiosityDelta: 12,
            emotion: 'encouraging',
          },
          {
            label: 'Paint a little floating music note',
            response: 'Now you can almost hear the morning song from the page.',
            nextNodeId: 'end-story',
            warmthDelta: 18,
            curiosityDelta: 28,
            emotion: 'smile',
          },
        ],
      },
      'end-soft': {
        id: 'end-soft',
        sceneTitle: 'Ending · Unhurried Morning',
        text: 'You rinse the brushes clean and step into the rest of the day at your own calm pace, carrying a small square of sunlight in your sketchbook.',
        emotion: 'calm',
        endingTitle: 'Unhurried Morning',
        endingSummary: 'You embraced soft edges, patience, and gentle beginnings.',
      },
      'end-story': {
        id: 'end-story',
        sceneTitle: 'Ending · Storybook Sketch',
        text: 'Your finished page looks pulled straight from an illustrated journal — lively, bright, and full of little details worth keeping.',
        emotion: 'happy',
        endingTitle: 'Storybook Sketch',
        endingSummary: 'You turned a quiet garden corner into a lively miniature tale.',
      },
    },
  },
];

export function calculateQuestScore(warmth: number, curiosity: number): number {
  return Math.max(40, Math.min(200, Math.round(warmth + curiosity + 20)));
}
