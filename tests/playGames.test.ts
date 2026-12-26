import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ACTIVE_GAME_IDS } from '../src/types/companion';
import {
  GAME_REGISTRY,
  filterGames,
  getDailyFeaturedGame,
  getGameById,
} from '../src/components/Play/gameRegistry';
import { ONLINE_ROOM_AVAILABILITY } from '../src/components/Play/multiplayerTypes';
import {
  COMPANION_STORIES,
  STAR_CATCHER_CONFIG,
  buildCharacterGuessRound,
  calculateMemoryScore,
  calculateQuestScore,
  calculateQuizAnswerPoints,
  checkBasketCatch,
  chooseTttAiMove,
  createMemoryDeck,
  detectTttWinner,
  evaluateRpsRound,
  isDrawGuessCorrect,
  isTttDraw,
  isWordQuestAnswerCorrect,
  maskDrawPrompt,
  pickCompanionRpsMove,
  pickQuizDuelRound,
  pickWordQuestRound,
  scrambleWord,
} from '../src/components/Play/gameLogic';
import { storage } from '../src/services/storage';

const origLocalStorage = (globalThis as any).localStorage;

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

describe('Play & Win 9-Game Registry, Pure Logic & Persistence', () => {
  beforeEach(() => {
    (globalThis as any).localStorage = new MemoryStorage();
  });

  afterEach(() => {
    (globalThis as any).localStorage = origLocalStorage;
  });

  it('registers strictly 9 unique playable games aligned with ACTIVE_GAME_IDS', () => {
    assert.equal(GAME_REGISTRY.length, 9);
    const ids = GAME_REGISTRY.map((g) => g.id);
    assert.equal(new Set(ids).size, 9);
    assert.deepEqual([...ids].sort(), [...ACTIVE_GAME_IDS].sort());

    assert.equal(getGameById('star-catcher')?.title, 'Star Catcher');
    assert.equal(getGameById('unknown-id'), null);
    assert.equal(ONLINE_ROOM_AVAILABILITY.onlineRoomsSupported, false);

    assert.equal(filterGames('classic', '').length, 2);
    assert.equal(filterGames('all', 'trivia').length, 2);
    assert.equal(filterGames('all', 'quiz').length, 1);
    assert.equal(filterGames('all', 'zzz-nonexistent').length, 0);

    const featuredA = getDailyFeaturedGame('2026-12-26');
    const featuredB = getDailyFeaturedGame('2026-12-26');
    assert.equal(featuredA.id, featuredB.id);
  });

  it('builds balanced Memory Match decks and computes positive scores', () => {
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const deck = createMemoryDeck(diff, () => 0.42);
      const counts = new Map<string, number>();
      for (const card of deck) counts.set(card.pairId, (counts.get(card.pairId) ?? 0) + 1);
      for (const count of counts.values()) assert.equal(count, 2);
      assert.ok(calculateMemoryScore(diff, 12, 30) >= 40);
    }
  });

  it('generates Guess the Character rounds backed by all 3 real avatar IDs', () => {
    const round = buildCharacterGuessRound('mixed', () => 0.3);
    assert.equal(round.length, 6);
    for (const q of round) {
      assert.equal(q.options.length, 3);
      assert.ok(q.options.some((o) => o.id === q.targetId));
    }
  });

  it('evaluates Rock Paper Scissors rules and companion AI moves', () => {
    assert.equal(evaluateRpsRound('rock', 'scissors'), 'p1');
    assert.equal(evaluateRpsRound('paper', 'scissors'), 'p2');
    assert.equal(evaluateRpsRound('paper', 'paper'), 'draw');
    const ai = pickCompanionRpsMove(['rock', 'rock', 'rock'], () => 0.1);
    assert.equal(ai, 'paper');
  });

  it('scrambles Word Quest answers, validates guesses, and picks rounds', () => {
    const scrambled = scrambleWord('LANTERN', () => 0.25);
    assert.notEqual(scrambled, 'LANTERN');
    assert.equal(scrambled.split('').sort().join(''), 'LANTERN'.split('').sort().join(''));
    assert.equal(isWordQuestAnswerCorrect('  lantern! ', 'LANTERN'), true);
    assert.equal(isWordQuestAnswerCorrect('wrong', 'LANTERN'), false);
    assert.equal(pickWordQuestRound('scramble', 4, () => 0.2).length, 4);
    assert.equal(pickWordQuestRound('riddle', 4, () => 0.2).length, 4);
  });

  it('detects Tic-Tac-Toe outcomes and minimax AI blocks immediate wins', () => {
    assert.deepEqual(detectTttWinner(['X', 'X', 'X', null, 'O', 'O', null, null, null]), {
      winner: 'X',
      line: [0, 1, 2],
    });
    assert.equal(isTttDraw(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']), true);
    // Player X threatens index 2; unbeatable AI (O) must block at 2
    const blockMove = chooseTttAiMove(
      ['X', 'X', null, null, 'O', null, null, null, null],
      'unbeatable',
      'O'
    );
    assert.equal(blockMove, 2);
  });

  it('scores Quiz Duel, Star Catcher collisions, Draw & Guess, and Companion Quest endings', () => {
    const quizRound = pickQuizDuelRound(6, () => 0.5);
    assert.equal(quizRound.length, 6);
    assert.equal(calculateQuizAnswerPoints(false, 12), 0);
    assert.ok(calculateQuizAnswerPoints(true, 10) > calculateQuizAnswerPoints(true, 2));

    assert.equal(
      checkBasketCatch(
        { x: 0.5, y: STAR_CATCHER_CONFIG.basketY, radius: 0.03 },
        0.5
      ),
      true
    );
    assert.equal(
      checkBasketCatch(
        { x: 0.1, y: STAR_CATCHER_CONFIG.basketY, radius: 0.03 },
        0.8
      ),
      false
    );

    assert.equal(maskDrawPrompt('Teacup', true), 'T _ _ _ _ _');
    assert.equal(isDrawGuessCorrect('paper plane', 'Paper Plane'), true);
    assert.equal(isDrawGuessCorrect('lantern', 'Lotus'), false);

    assert.equal(COMPANION_STORIES.length, 3);
    for (const story of COMPANION_STORIES) {
      assert.ok(story.nodes[story.startNodeId]);
      const endings = Object.values(story.nodes).filter((n) => Boolean(n.endingTitle));
      assert.ok(endings.length >= 2);
    }
    assert.ok(calculateQuestScore(40, 40) >= 40);
  });

  it('persists stats, daily bonus once per day, and unlocks Arcade All-Rounder across all 9 games', () => {
    let lastReward: ReturnType<typeof storage.recordGameCompletion> | null = null;
    for (const game of GAME_REGISTRY) {
      lastReward = storage.recordGameCompletion({
        gameId: game.id,
        gameTitle: game.title,
        score: 80,
        xpReward: 20,
        outcome: 'win',
        mode: 'Solo',
        isDailyFeatured: game.id === GAME_REGISTRY[0].id,
      });
    }

    assert.ok(lastReward);
    // 9 * 20 + 10 daily bonus = 190 XP
    assert.equal(lastReward.progress.xp, 190);
    assert.equal(lastReward.progress.playStats?.wins, 9);
    assert.equal(lastReward.progress.playStats?.recentGames.length, 9);
    assert.ok(lastReward.progress.achievements.some((a) => a.id === 'all-rounder'));

    // Repeating featured game on the same day does not double-grant the +10 bonus
    const repeat = storage.recordGameCompletion({
      gameId: GAME_REGISTRY[0].id,
      gameTitle: GAME_REGISTRY[0].title,
      score: 120,
      xpReward: 20,
      outcome: 'win',
      mode: 'Solo',
      isDailyFeatured: true,
    });
    assert.equal(repeat.progress.xp, 210);
    assert.equal(repeat.progress.bestScores[GAME_REGISTRY[0].id], 120);
  });
});
