import React, { useEffect, useRef, useState } from 'react';
import { EyeOff, Hand, Scissors, Shield } from 'lucide-react';
import { playGameSound } from '../../services/gameAudio';
import {
  RPS_MOVES,
  evaluateRpsRound,
  pickCompanionRpsMove,
  type RpsMove,
  type RpsRoundOutcome,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('rock-paper-scissors')!;

const MOVE_ICON: Record<RpsMove, React.ComponentType<{ className?: string }>> = {
  rock: Shield,
  paper: Hand,
  scissors: Scissors,
};

interface RoundLog {
  round: number;
  p1: RpsMove;
  p2: RpsMove;
  outcome: RpsRoundOutcome;
}

export const RockPaperScissorsGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [playMode, setPlayMode] = useState<'solo' | 'local-2p'>('solo');
  const [targetWins, setTargetWins] = useState<2 | 3>(2); // best of 3 or 5
  const [phase, setPhase] = useState<'ready' | 'p1' | 'handoff' | 'p2' | 'round-result' | 'done'>('ready');
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [p1Pick, setP1Pick] = useState<RpsMove | null>(null);
  const [p2Pick, setP2Pick] = useState<RpsMove | null>(null);
  const [p1History, setP1History] = useState<RpsMove[]>([]);
  const [roundOutcome, setRoundOutcome] = useState<RpsRoundOutcome | null>(null);
  const [logs, setLogs] = useState<RoundLog[]>([]);
  const completedRef = useRef(false);

  const opponentName = playMode === 'solo' ? companionName : 'Player 2';
  const p1Label = playMode === 'solo' ? 'You' : 'Player 1';

  const startMatch = (nextMode: 'solo' | 'local-2p' = playMode, nextTarget: 2 | 3 = targetWins) => {
    completedRef.current = false;
    setPlayMode(nextMode);
    setTargetWins(nextTarget);
    setP1Score(0);
    setP2Score(0);
    setP1Pick(null);
    setP2Pick(null);
    setP1History([]);
    setRoundOutcome(null);
    setLogs([]);
    setPhase('p1');
    playGameSound('tap', soundEnabled);
  };

  const resolveRound = (first: RpsMove, second: RpsMove) => {
    const outcome = evaluateRpsRound(first, second);
    const nextP1 = p1Score + (outcome === 'p1' ? 1 : 0);
    const nextP2 = p2Score + (outcome === 'p2' ? 1 : 0);
    setP1Pick(first);
    setP2Pick(second);
    setP1Score(nextP1);
    setP2Score(nextP2);
    setRoundOutcome(outcome);
    setLogs((prev) => [{ round: prev.length + 1, p1: first, p2: second, outcome }, ...prev].slice(0, 6));

    if (outcome === 'p1') playGameSound('correct', soundEnabled);
    else if (outcome === 'p2') playGameSound('wrong', soundEnabled);
    else playGameSound('draw', soundEnabled);

    if (nextP1 >= targetWins || nextP2 >= targetWins) {
      if (!completedRef.current) {
        completedRef.current = true;
        const playerWon = nextP1 > nextP2;
        const score = nextP1 * 50 + (playerWon ? 40 : 0);
        const xp = playerWon ? (targetWins === 3 ? 28 : 22) : 15;
        setPhase('done');
        playGameSound(playerWon ? 'win' : 'lose', soundEnabled);
        onComplete({
          score,
          xpReward: xp,
          outcome: playMode === 'local-2p' ? 'completed' : playerWon ? 'win' : 'loss',
          mode: `${playMode === 'solo' ? 'Solo' : 'Local 2P'} · Best of ${targetWins === 2 ? 3 : 5}`,
        });
      }
      return;
    }

    setPhase('round-result');
  };

  const handleMove = (move: RpsMove) => {
    if (phase === 'p1') {
      playGameSound('tap', soundEnabled);
      if (playMode === 'solo') {
        const aiMove = pickCompanionRpsMove(p1History);
        setP1History((h) => [...h, move]);
        resolveRound(move, aiMove);
      } else {
        setP1Pick(move);
        setP2Pick(null);
        setPhase('handoff');
      }
    } else if (phase === 'p2' && p1Pick) {
      resolveRound(p1Pick, move);
    }
  };

  useEffect(() => {
    if (phase !== 'p1' && phase !== 'p2') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'r') handleMove('rock');
      else if (k === 'p') handleMove('paper');
      else if (k === 's') handleMove('scissors');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const renderMoveButtons = (activeLabel: string) => (
    <div className="space-y-4">
      <p className="text-center text-sm font-semibold text-[var(--text-primary)]">{activeLabel}</p>
      <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
        {RPS_MOVES.map((m) => {
          const Icon = MOVE_ICON[m.id];
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleMove(m.id)}
              className="min-h-[104px] rounded-2xl atmiya-card-interactive flex flex-col items-center justify-center gap-2 cursor-pointer p-3"
            >
              <Icon className="w-7 h-7 text-[var(--accent-ink)]" />
              <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                {m.label}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Key {m.label[0]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <GameLayout
      title={meta.title}
      subtitle="Play solo against Ātmiya or pass the device for a quick local 2-player duel."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      soundEnabled={soundEnabled}
      onRestart={phase !== 'ready' ? () => startMatch(playMode, targetWins) : undefined}
      onBackToHub={onBackToHub}
      hudItems={[
        { label: p1Label, value: p1Score, highlight: p1Score > p2Score },
        { label: opponentName, value: p2Score, highlight: p2Score > p1Score },
        { label: 'Target', value: `First to ${targetWins}` },
      ]}
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="Pick your match style"
          description="Rock crushes Scissors, Scissors snip Paper, Paper wraps Rock. Local 2-Player hides Player 1’s move between turns."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'Best of three? I promise I won’t peek.',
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
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                {[
                  { target: 2 as const, label: 'Best of 3' },
                  { target: 3 as const, label: 'Best of 5' },
                ].map((opt) => (
                  <button
                    key={opt.target}
                    type="button"
                    onClick={() => setTargetWins(opt.target)}
                    className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                      targetWins === opt.target
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          }
          startLabel="Start Match"
          onStart={() => startMatch(playMode, targetWins)}
        />
      ) : phase === 'done' ? (
        <GameResultScreen
          outcome={playMode === 'local-2p' ? 'completed' : p1Score > p2Score ? 'win' : 'loss'}
          title={
            p1Score > p2Score
              ? playMode === 'solo'
                ? 'You won the match!'
                : 'Player 1 wins!'
              : playMode === 'solo'
              ? `${companionName} takes this round`
              : 'Player 2 wins!'
          }
          summary={`Final score: ${p1Label} ${p1Score} – ${p2Score} ${opponentName}.`}
          stats={[
            { label: p1Label, value: p1Score },
            { label: opponentName, value: p2Score },
            { label: 'Rounds', value: logs.length },
          ]}
          xpEarned={p1Score > p2Score ? (targetWins === 3 ? 28 : 22) : 15}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line:
              p1Score > p2Score
                ? 'Nicely played! Want a rematch?'
                : 'Good game! Let’s go again whenever you like.',
          }}
          onPlayAgain={() => startMatch(playMode, targetWins)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        <div className="space-y-6">
          {phase === 'p1' && renderMoveButtons(`${p1Label}, choose your move`)}
          {phase === 'p2' && renderMoveButtons('Player 2, choose your move')}

          {phase === 'handoff' && (
            <div className="py-10 px-4 rounded-2xl atmiya-card-subtle text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] flex items-center justify-center mx-auto">
                <EyeOff className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Player 1’s move is locked in
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Pass the device to Player 2, then tap below to pick secretly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhase('p2')}
                className="h-11 px-6 rounded-xl atmiya-btn-primary text-sm font-semibold cursor-pointer"
              >
                Ready for Player 2
              </button>
            </div>
          )}

          {phase === 'round-result' && p1Pick && p2Pick && (
            <div className="py-6 px-4 rounded-2xl atmiya-card-subtle text-center space-y-4">
              <p className="text-xs font-semibold text-[var(--accent-ink)]">
                {roundOutcome === 'draw'
                  ? 'It’s a draw — no points awarded'
                  : roundOutcome === 'p1'
                  ? `${p1Label} wins the round`
                  : `${opponentName} wins the round`}
              </p>
              <div className="flex items-center justify-center gap-6 sm:gap-10">
                {[
                  { label: p1Label, move: p1Pick },
                  { label: opponentName, move: p2Pick },
                ].map((side) => {
                  const Icon = MOVE_ICON[side.move];
                  return (
                    <div key={side.label} className="space-y-1.5">
                      <div className="w-16 h-16 rounded-2xl atmiya-card flex items-center justify-center mx-auto">
                        <Icon className="w-7 h-7 text-[var(--accent-ink)]" />
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">{side.label}</div>
                      <div className="text-sm font-bold text-[var(--text-primary)] capitalize">
                        {side.move}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  setP1Pick(null);
                  setP2Pick(null);
                  setPhase('p1');
                }}
                className="h-10 px-6 rounded-xl atmiya-btn-primary text-xs font-semibold cursor-pointer"
              >
                Next Round
              </button>
            </div>
          )}

          {logs.length > 0 && (
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
              <p className="text-xs font-semibold text-[var(--text-muted)]">Recent rounds</p>
              <div className="space-y-1.5">
                {logs.map((log) => (
                  <div
                    key={log.round}
                    className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]"
                  >
                    <span className="tabular-nums">
                      Round {log.round} · {log.p1} vs. {log.p2}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {log.outcome === 'draw'
                        ? 'Draw'
                        : log.outcome === 'p1'
                        ? p1Label
                        : opponentName}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </GameLayout>
  );
};
