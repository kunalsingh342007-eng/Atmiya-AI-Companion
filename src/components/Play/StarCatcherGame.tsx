import React, { useCallback, useEffect, useRef, useState } from 'react';
import { playGameSound } from '../../services/gameAudio';
import {
  STAR_CATCHER_CONFIG,
  checkBasketCatch,
  type FallingItem,
  type StarItemKind,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GamePausedOverlay,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('star-catcher')!;

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export const StarCatcherGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'paused' | 'done'>('ready');
  const [hudScore, setHudScore] = useState(0);
  const [hudLives, setHudLives] = useState(STAR_CATCHER_CONFIG.initialLives);
  const [hudTime, setHudTime] = useState(STAR_CATCHER_CONFIG.durationSec);
  const [hudCombo, setHudCombo] = useState(0);
  const [caughtCount, setCaughtCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const basketXRef = useRef(0.5);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const itemsRef = useRef<FallingItem[]>([]);
  const nextIdRef = useRef(1);
  const spawnAccumRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(STAR_CATCHER_CONFIG.initialLives);
  const comboRef = useRef(0);
  const caughtRef = useRef(0);
  const timeLeftRef = useRef(STAR_CATCHER_CONFIG.durationSec);
  const phaseRef = useRef(phase);
  const completedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  phaseRef.current = phase;
  soundEnabledRef.current = soundEnabled;

  const finishGame = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    const finalScore = scoreRef.current;
    const survived = livesRef.current > 0;
    const xpReward = Math.min(35, Math.max(16, 16 + Math.floor(finalScore / 20)));
    setPhase('done');
    playGameSound(survived && finalScore >= 60 ? 'win' : 'draw', soundEnabledRef.current);
    onComplete({
      score: finalScore,
      xpReward,
      outcome: survived && finalScore >= 60 ? 'win' : 'completed',
      mode: 'Solo Arcade',
    });
  }, [onComplete]);

  const startGame = () => {
    completedRef.current = false;
    basketXRef.current = 0.5;
    itemsRef.current = [];
    spawnAccumRef.current = 0.25;
    scoreRef.current = 0;
    livesRef.current = STAR_CATCHER_CONFIG.initialLives;
    comboRef.current = 0;
    caughtRef.current = 0;
    timeLeftRef.current = STAR_CATCHER_CONFIG.durationSec;
    setHudScore(0);
    setHudLives(STAR_CATCHER_CONFIG.initialLives);
    setHudCombo(0);
    setCaughtCount(0);
    setHudTime(STAR_CATCHER_CONFIG.durationSec);
    setPhase('playing');
    playGameSound('tap', soundEnabled);
  };

  // Keyboard controls
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'paused') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = true;
      if (e.key === ' ') {
        e.preventDefault();
        setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysRef.current.left = false;
      keysRef.current.right = false;
    };
  }, [phase]);

  // Canvas simulation loop with complete rAF cleanup
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;

    const renderFrame = (now: number) => {
      if (phaseRef.current !== 'playing') return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      // Handle DPR resizing cleanly
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(240, Math.round(rect.width * dpr));
      const targetH = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;

      // Move basket
      const moveSpeed = prefersReducedMotion ? 0.62 : 0.78;
      if (keysRef.current.left) basketXRef.current -= moveSpeed * dt;
      if (keysRef.current.right) basketXRef.current += moveSpeed * dt;
      basketXRef.current = Math.max(0.09, Math.min(0.91, basketXRef.current));

      // Countdown
      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
      if (timeLeftRef.current <= 0) {
        finishGame();
        return;
      }

      // Spawn falling objects
      spawnAccumRef.current -= dt;
      if (spawnAccumRef.current <= 0) {
        const progress = 1 - timeLeftRef.current / STAR_CATCHER_CONFIG.durationSec;
        spawnAccumRef.current = prefersReducedMotion
          ? 0.9 - progress * 0.2
          : Math.max(0.36, 0.72 - progress * 0.26);

        const roll = Math.random();
        const kind: StarItemKind = roll < 0.24 ? 'cloud' : roll < 0.42 ? 'lotus' : 'star';
        const baseSpeed = prefersReducedMotion ? 0.24 : 0.34;
        itemsRef.current.push({
          id: nextIdRef.current++,
          kind,
          x: 0.08 + Math.random() * 0.84,
          y: -0.05,
          speed: baseSpeed + progress * 0.22 + Math.random() * 0.08,
          radius: kind === 'cloud' ? 0.042 : 0.036,
        });
      }

      // Update items & check catches
      const nextItems: FallingItem[] = [];
      let stateChanged = false;
      for (const item of itemsRef.current) {
        item.y += item.speed * dt;
        if (checkBasketCatch(item, basketXRef.current)) {
          stateChanged = true;
          if (item.kind === 'cloud') {
            livesRef.current = Math.max(0, livesRef.current - 1);
            comboRef.current = 0;
            playGameSound('wrong', soundEnabledRef.current);
            if (livesRef.current <= 0) {
              finishGame();
              return;
            }
          } else {
            caughtRef.current += 1;
            comboRef.current += 1;
            const mult = Math.min(3, 1 + Math.floor((comboRef.current - 1) / 4));
            const base =
              item.kind === 'lotus'
                ? STAR_CATCHER_CONFIG.lotusPoints
                : STAR_CATCHER_CONFIG.starPoints;
            scoreRef.current += base * mult;
            playGameSound(item.kind === 'lotus' ? 'combo' : 'match', soundEnabledRef.current);
          }
          continue;
        }
        if (item.y <= 1.08) {
          nextItems.push(item);
        } else if (item.kind !== 'cloud') {
          comboRef.current = 0;
        }
      }
      itemsRef.current = nextItems;

      // Sync HUD ~10x/sec or immediately on catch/hit
      hudTick += dt;
      if (stateChanged || hudTick >= 0.12) {
        hudTick = 0;
        setHudScore(scoreRef.current);
        setHudLives(livesRef.current);
        setHudCombo(comboRef.current);
        setCaughtCount(caughtRef.current);
        setHudTime(Math.ceil(timeLeftRef.current));
      }

      // Draw calm twilight night sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#1e1624');
      skyGrad.addColorStop(0.65, '#2b202f');
      skyGrad.addColorStop(1, '#3b2b36');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle static backdrop dust stars
      ctx.fillStyle = 'rgba(245, 238, 230, 0.25)';
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 73) % 100) / 100 * w;
        const sy = ((i * 41) % 72) / 100 * h;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1, dpr * 1.1), 0, Math.PI * 2);
        ctx.fill();
      }

      // Falling items
      const minDim = Math.min(w, h);
      for (const item of itemsRef.current) {
        const px = item.x * w;
        const py = item.y * h;
        const r = item.radius * minDim;
        if (item.kind === 'star') {
          drawStarShape(ctx, px, py, r * 1.1, r * 0.48, '#e3be76');
        } else if (item.kind === 'lotus') {
          drawStarShape(ctx, px, py, r * 1.15, r * 0.56, '#e8a8be');
          ctx.beginPath();
          ctx.arc(px, py, r * 0.28, 0, Math.PI * 2);
          ctx.fillStyle = '#fff8f2';
          ctx.fill();
        } else {
          // Soft dark rain cloud
          ctx.fillStyle = '#5c5a6d';
          ctx.beginPath();
          ctx.arc(px - r * 0.45, py, r * 0.62, 0, Math.PI * 2);
          ctx.arc(px + r * 0.45, py, r * 0.56, 0, Math.PI * 2);
          ctx.arc(px, py - r * 0.28, r * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(235, 165, 165, 0.55)';
          ctx.lineWidth = Math.max(1.5, dpr * 1.2);
          ctx.beginPath();
          ctx.moveTo(px - r * 0.28, py + r * 0.35);
          ctx.lineTo(px - r * 0.4, py + r * 0.75);
          ctx.moveTo(px + r * 0.22, py + r * 0.35);
          ctx.lineTo(px + r * 0.1, py + r * 0.75);
          ctx.stroke();
        }
      }

      // Basket
      const bx = basketXRef.current * w;
      const by = STAR_CATCHER_CONFIG.basketY * h;
      const bw = STAR_CATCHER_CONFIG.basketWidth * w;
      const bh = STAR_CATCHER_CONFIG.basketHeight * h;

      ctx.fillStyle = '#b86c86';
      ctx.beginPath();
      ctx.moveTo(bx - bw / 2, by - bh / 2);
      ctx.lineTo(bx + bw / 2, by - bh / 2);
      ctx.lineTo(bx + bw * 0.36, by + bh / 2);
      ctx.lineTo(bx - bw * 0.36, by + bh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f5eee6';
      ctx.lineWidth = Math.max(1.5, dpr * 1.5);
      ctx.stroke();

      // Basket glow rim
      ctx.strokeStyle = 'rgba(207, 166, 96, 0.85)';
      ctx.lineWidth = Math.max(2, dpr * 2);
      ctx.beginPath();
      ctx.moveTo(bx - bw / 2, by - bh / 2);
      ctx.lineTo(bx + bw / 2, by - bh / 2);
      ctx.stroke();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [phase, prefersReducedMotion, finishGame]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / Math.max(1, rect.width);
    basketXRef.current = Math.max(0.09, Math.min(0.91, normX));
  };

  return (
    <GameLayout
      title={meta.title}
      subtitle="Catch golden stars and rose lotus sparks while dodging rain clouds."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      supportsPause
      isPlaying={phase === 'playing'}
      isPaused={phase === 'paused'}
      soundEnabled={soundEnabled}
      onTogglePause={() => setPhase((p) => (p === 'playing' ? 'paused' : 'playing'))}
      onRestart={phase !== 'ready' ? startGame : undefined}
      onBackToHub={onBackToHub}
      hudItems={[
        { label: 'Score', value: hudScore, highlight: true },
        { label: 'Hearts', value: `${hudLives}/${STAR_CATCHER_CONFIG.initialLives}` },
        { label: 'Combo', value: `×${Math.min(3, 1 + Math.floor(Math.max(0, hudCombo - 1) / 4))}` },
        { label: 'Time', value: `${hudTime}s` },
      ]}
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="Catch the falling starlight"
          description="Gold stars grant +10, rose lotus sparks grant +25, and rain clouds cost 1 heart. Runs cleanly with keyboard or touch."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'Hold steady under the lotus sparks for quick combos!',
          }}
          startLabel="Start Catching"
          onStart={startGame}
        />
      ) : phase === 'done' ? (
        <GameResultScreen
          outcome={hudLives > 0 && hudScore >= 60 ? 'win' : 'completed'}
          title={hudLives > 0 ? 'Lantern Full!' : 'Rain Caught You'}
          summary={`You caught ${caughtCount} stars and sparks in this run.`}
          stats={[
            { label: 'Score', value: hudScore },
            { label: 'Caught', value: caughtCount },
            { label: 'Hearts Left', value: hudLives },
          ]}
          xpEarned={Math.min(35, Math.max(16, 16 + Math.floor(hudScore / 20)))}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'That sky was so cozy — ready to chase an even higher score?',
          }}
          onPlayAgain={startGame}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        <div className="space-y-3">
          <div className="relative rounded-2xl overflow-hidden border border-[var(--border-hairline)] touch-none select-none">
            {phase === 'paused' && (
              <GamePausedOverlay
                onResume={() => setPhase('playing')}
                onRestart={startGame}
              />
            )}
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerMove}
              onPointerMove={(e) => {
                if (e.buttons === 1 || e.pointerType === 'touch' || e.pointerType === 'pen') {
                  handlePointerMove(e);
                }
              }}
              aria-label="Star Catcher game canvas"
              className="block w-full h-[360px] sm:h-[420px] cursor-crosshair"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>Gold star +10 · Rose lotus +25 · Rain cloud −1 heart</span>
            <div className="flex sm:hidden items-center gap-2">
              <button
                type="button"
                onPointerDown={() => (keysRef.current.left = true)}
                onPointerUp={() => (keysRef.current.left = false)}
                onPointerLeave={() => (keysRef.current.left = false)}
                className="h-10 px-4 rounded-xl atmiya-btn-secondary font-semibold"
              >
                Left
              </button>
              <button
                type="button"
                onPointerDown={() => (keysRef.current.right = true)}
                onPointerUp={() => (keysRef.current.right = false)}
                onPointerLeave={() => (keysRef.current.right = false)}
                className="h-10 px-4 rounded-xl atmiya-btn-secondary font-semibold"
              >
                Right
              </button>
            </div>
          </div>
        </div>
      )}
    </GameLayout>
  );
};
