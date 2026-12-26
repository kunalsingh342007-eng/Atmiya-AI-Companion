import React, { useEffect, useRef, useState } from 'react';
import { playGameSound } from '../../services/gameAudio';
import {
  chooseTttAiMove,
  detectTttWinner,
  isTttDraw,
  type TttBoard,
  type TttDifficulty,
  type TttMark,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('tic-tac-toe')!;
const EMPTY_BOARD: TttBoard = Array(9).fill(null);

export const TicTacToeGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [playMode, setPlayMode] = useState<'solo' | 'local-2p'>('solo');
  const [difficulty, setDifficulty] = useState<TttDifficulty>('medium');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [board, setBoard] = useState<TttBoard>(() => [...EMPTY_BOARD]);
  const [turn, setTurn] = useState<TttMark>('X');
  const [scores, setScores] = useState({ x: 0, o: 0, draws: 0 });
  const [resultInfo, setResultInfo] = useState<{
    outcome: 'win' | 'loss' | 'draw' | 'completed';
    title: string;
    summary: string;
    xp: number;
    score: number;
  } | null>(null);

  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    };
  }, []);

  const winState = detectTttWinner(board);

  const finishBoard = (nextBoard: TttBoard) => {
    const win = detectTttWinner(nextBoard);
    if (win) {
      if (completedRef.current) return true;
      completedRef.current = true;
      const isX = win.winner === 'X';
      setScores((prev) => ({
        ...prev,
        x: prev.x + (isX ? 1 : 0),
        o: prev.o + (isX ? 0 : 1),
      }));

      const playerWon = playMode === 'solo' && isX;
      const xp =
        playMode === 'local-2p'
          ? 18
          : playerWon
          ? difficulty === 'unbeatable'
            ? 30
            : difficulty === 'medium'
            ? 24
            : 18
          : 14;
      const numericScore =
        playMode === 'local-2p'
          ? 100
          : playerWon
          ? difficulty === 'unbeatable'
            ? 150
            : difficulty === 'medium'
            ? 120
            : 90
          : 40;

      const info = {
        outcome: playMode === 'local-2p' ? ('completed' as const) : playerWon ? ('win' as const) : ('loss' as const),
        title:
          playMode === 'local-2p'
            ? `${isX ? 'Player 1 (X)' : 'Player 2 (O)'} wins!`
            : isX
            ? 'You won!'
            : `${companionName} wins this grid`,
        summary: `Three ${win.winner}s lined up cleanly.`,
        xp,
        score: numericScore,
      };
      setResultInfo(info);
      setPhase('done');
      playGameSound(playerWon || playMode === 'local-2p' ? 'win' : 'lose', soundEnabled);
      onComplete({
        score: info.score,
        xpReward: info.xp,
        outcome: info.outcome,
        mode: playMode === 'solo' ? `AI (${difficulty})` : 'Local 2P',
      });
      return true;
    }

    if (isTttDraw(nextBoard)) {
      if (completedRef.current) return true;
      completedRef.current = true;
      setScores((prev) => ({ ...prev, draws: prev.draws + 1 }));
      const info = {
        outcome: 'draw' as const,
        title: 'Balanced draw!',
        summary: 'Neither side gave away an opening.',
        xp: difficulty === 'unbeatable' && playMode === 'solo' ? 24 : 16,
        score: difficulty === 'unbeatable' && playMode === 'solo' ? 100 : 70,
      };
      setResultInfo(info);
      setPhase('done');
      playGameSound('draw', soundEnabled);
      onComplete({
        score: info.score,
        xpReward: info.xp,
        outcome: 'draw',
        mode: playMode === 'solo' ? `AI (${difficulty})` : 'Local 2P',
      });
      return true;
    }

    return false;
  };

  const startBoard = (nextMode: 'solo' | 'local-2p' = playMode, nextDiff: TttDifficulty = difficulty) => {
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    completedRef.current = false;
    setPlayMode(nextMode);
    setDifficulty(nextDiff);
    setBoard([...EMPTY_BOARD]);
    setTurn('X');
    setResultInfo(null);
    setPhase('playing');
    playGameSound('tap', soundEnabled);
  };

  const handleCellClick = (index: number) => {
    if (phase !== 'playing' || board[index] !== null) return;
    if (playMode === 'solo' && turn !== 'X') return;

    const nextBoard = [...board];
    nextBoard[index] = turn;
    setBoard(nextBoard);
    playGameSound('tap', soundEnabled);

    if (finishBoard(nextBoard)) return;

    if (playMode === 'local-2p') {
      setTurn((t) => (t === 'X' ? 'O' : 'X'));
      return;
    }

    setTurn('O');
    aiTimeoutRef.current = setTimeout(() => {
      const aiMove = chooseTttAiMove(nextBoard, difficulty, 'O');
      if (aiMove === null) return;
      const afterAi = [...nextBoard];
      afterAi[aiMove] = 'O';
      setBoard(afterAi);
      playGameSound('flip', soundEnabled);
      if (!finishBoard(afterAi)) {
        setTurn('X');
      }
    }, 480);
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '9') {
        handleCellClick(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const oLabel = playMode === 'solo' ? companionName : 'Player 2';

  return (
    <GameLayout
      title={meta.title}
      subtitle="Line up three marks against Easy, Medium, or Unbeatable AI — or play locally with a friend."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      soundEnabled={soundEnabled}
      onRestart={phase !== 'ready' ? () => startBoard(playMode, difficulty) : undefined}
      onBackToHub={onBackToHub}
      hudItems={[
        { label: 'X', value: scores.x, highlight: turn === 'X' && phase === 'playing' },
        { label: 'O', value: scores.o, highlight: turn === 'O' && phase === 'playing' },
        { label: 'Draws', value: scores.draws },
      ]}
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="Choose your opponent"
          description="Unbeatable mode uses a minimax solver — holding it to a draw earns extra XP."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'I’ll be gentle on Easy… and very focused on Unbeatable.',
          }}
          options={
            <div className="space-y-2.5 flex flex-col items-center">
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
                  vs. {companionName}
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
                  Local 2-Player
                </button>
              </div>
              {playMode === 'solo' && (
                <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                  {(['easy', 'medium', 'unbeatable'] as TttDifficulty[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setDifficulty(level)}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                        difficulty === level
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              )}
            </div>
          }
          startLabel="Start Match"
          onStart={() => startBoard(playMode, difficulty)}
        />
      ) : phase === 'done' && resultInfo ? (
        <GameResultScreen
          outcome={resultInfo.outcome}
          title={resultInfo.title}
          summary={resultInfo.summary}
          stats={[
            { label: 'Score', value: resultInfo.score },
            { label: 'X Wins', value: scores.x },
            { label: 'O Wins', value: scores.o },
          ]}
          xpEarned={resultInfo.xp}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line:
              resultInfo.outcome === 'draw'
                ? 'That was a crisp stalemate!'
                : 'Quick rematch on the next grid?',
          }}
          onPlayAgain={() => startBoard(playMode, difficulty)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        <div className="space-y-4">
          <p className="text-center text-sm font-semibold text-[var(--text-primary)]">
            {turn === 'X'
              ? playMode === 'solo'
                ? 'Your turn (X)'
                : 'Player 1’s turn (X)'
              : `${oLabel}’s turn (O)`}
          </p>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-xs mx-auto">
            {board.map((cell, idx) => {
              const isWinCell = Boolean(winState?.line.includes(idx));
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleCellClick(idx)}
                  disabled={cell !== null || (playMode === 'solo' && turn !== 'X')}
                  aria-label={cell ? `Cell ${idx + 1}, ${cell}` : `Empty cell ${idx + 1}`}
                  className={`aspect-square rounded-2xl border-2 text-3xl sm:text-4xl font-bold flex items-center justify-center transition cursor-pointer disabled:cursor-default ${
                    isWinCell
                      ? 'bg-amber-500/20 border-amber-500 text-[var(--text-primary)]'
                      : cell === 'X'
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-ink)]'
                      : cell === 'O'
                      ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan-border)] text-[var(--accent-cyan-ink)]'
                      : 'bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  {cell ?? <span className="text-xs opacity-35">{idx + 1}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </GameLayout>
  );
};
