import React, { useEffect, useRef, useState } from 'react';
import { Eraser, EyeOff, Info, Trash2, Undo2 } from 'lucide-react';
import { playGameSound } from '../../services/gameAudio';
import {
  DRAW_GUESS_PROMPTS,
  isDrawGuessCorrect,
  maskDrawPrompt,
  shuffleArray,
  type DrawPrompt,
} from './gameLogic';
import { ONLINE_ROOM_AVAILABILITY, type RoomStrokePayload } from './multiplayerTypes';
import { getGameById } from './gameRegistry';
import {
  GameLayout,
  GameReadyScreen,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('draw-guess')!;

const INK_COLORS = [
  { id: 'espresso', hex: '#2a201d', label: 'Espresso' },
  { id: 'plum', hex: '#8e4a62', label: 'Rose Plum' },
  { id: 'terracotta', hex: '#b5654d', label: 'Terracotta' },
  { id: 'gold', hex: '#a67c37', label: 'Antique Gold' },
  { id: 'sage', hex: '#4d735e', label: 'Sage' },
  { id: 'slate', hex: '#3d506b', label: 'Slate Blue' },
];

const CANVAS_BG = '#fffcf7';

export const DrawAndGuessGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [playMode, setPlayMode] = useState<'local-2p' | 'solo'>('local-2p');
  const [phase, setPhase] = useState<'ready' | 'drawing' | 'handoff' | 'guessing' | 'done'>('ready');
  const [promptQueue, setPromptQueue] = useState<DrawPrompt[]>(() => shuffleArray(DRAW_GUESS_PROMPTS).slice(0, 3));
  const [roundIdx, setRoundIdx] = useState(0);
  const [brushColor, setBrushColor] = useState(INK_COLORS[0].hex);
  const [brushSize, setBrushSize] = useState(5);
  const [isEraser, setIsEraser] = useState(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const [guessInput, setGuessInput] = useState('');
  const [guessHintShown, setGuessHintShown] = useState(false);
  const [guessFeedback, setGuessFeedback] = useState<'none' | 'wrong'>('none');
  const [score, setScore] = useState(0);
  const [roundsWon, setRoundsWon] = useState(0);
  const [savedDataUrl, setSavedDataUrl] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<RoomStrokePayload[]>([]);
  const activeStrokeRef = useRef<RoomStrokePayload | null>(null);
  const completedRef = useRef(false);

  const currentPrompt = promptQueue[roundIdx];

  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const stroke of strokesRef.current) {
      if (stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.isEraser ? CANVAS_BG : stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.moveTo(stroke.points[0].x * canvas.width, stroke.points[0].y * canvas.height);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x * canvas.width, stroke.points[i].y * canvas.height);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (phase === 'drawing') {
      redrawCanvas();
    }
  }, [phase, roundIdx]);

  const startSession = (nextMode: 'local-2p' | 'solo' = playMode) => {
    completedRef.current = false;
    setPlayMode(nextMode);
    setPromptQueue(shuffleArray(DRAW_GUESS_PROMPTS).slice(0, nextMode === 'solo' ? 1 : 3));
    setRoundIdx(0);
    setScore(0);
    setRoundsWon(0);
    strokesRef.current = [];
    setStrokeCount(0);
    setSavedDataUrl('');
    setGuessInput('');
    setGuessHintShown(false);
    setGuessFeedback('none');
    setPhase('drawing');
    playGameSound('tap', soundEnabled);
  };

  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'drawing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormPoint(e);
    const stroke: RoomStrokePayload = {
      id: `s_${Date.now()}_${strokesRef.current.length}`,
      color: brushColor,
      size: isEraser ? brushSize * 3 : brushSize,
      isEraser,
      points: [pt, pt],
    };
    activeStrokeRef.current = stroke;
    strokesRef.current.push(stroke);
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'drawing' || !activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(getNormPoint(e));
    redrawCanvas();
  };

  const handlePointerUp = () => {
    activeStrokeRef.current = null;
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
    playGameSound('tap', soundEnabled);
  };

  const handleClear = () => {
    strokesRef.current = [];
    setStrokeCount(0);
    redrawCanvas();
    playGameSound('tap', soundEnabled);
  };

  const finishDrawing = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      setSavedDataUrl(canvas.toDataURL('image/png'));
    }
    if (playMode === 'solo') {
      if (completedRef.current) return;
      completedRef.current = true;
      const earnedScore = Math.min(120, 40 + strokeCount * 8);
      setScore(earnedScore);
      setRoundsWon(1);
      setPhase('done');
      playGameSound('win', soundEnabled);
      onComplete({
        score: earnedScore,
        xpReward: 20,
        outcome: 'completed',
        mode: 'Solo Sketch',
      });
      return;
    }
    setGuessInput('');
    setGuessHintShown(false);
    setGuessFeedback('none');
    setPhase('handoff');
    playGameSound('tap', soundEnabled);
  };

  const advanceOrEndRound = (wonRound: boolean) => {
    const nextScore = score + (wonRound ? (guessHintShown ? 35 : 50) : 0);
    const nextWon = roundsWon + (wonRound ? 1 : 0);
    setScore(nextScore);
    setRoundsWon(nextWon);

    if (roundIdx + 1 >= promptQueue.length) {
      if (completedRef.current) return;
      completedRef.current = true;
      setPhase('done');
      playGameSound(nextWon > 0 ? 'win' : 'draw', soundEnabled);
      onComplete({
        score: nextScore,
        xpReward: 16 + nextWon * 5,
        outcome: 'completed',
        mode: 'Local 2P',
      });
    } else {
      setRoundIdx((i) => i + 1);
      strokesRef.current = [];
      setStrokeCount(0);
      setSavedDataUrl('');
      setPhase('drawing');
    }
  };

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPrompt || !guessInput.trim()) return;
    if (isDrawGuessCorrect(guessInput, currentPrompt.word)) {
      playGameSound('correct', soundEnabled);
      advanceOrEndRound(true);
    } else {
      setGuessFeedback('wrong');
      playGameSound('wrong', soundEnabled);
    }
  };

  return (
    <GameLayout
      title={meta.title}
      subtitle="Sketch cozy prompts on a smooth canvas for local pass-and-guess rounds or solo practice."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      soundEnabled={soundEnabled}
      onRestart={phase !== 'ready' ? () => startSession(playMode) : undefined}
      onBackToHub={onBackToHub}
      hudItems={
        phase !== 'ready'
          ? [
              { label: 'Round', value: `${roundIdx + 1}/${promptQueue.length}`, highlight: true },
              { label: 'Score', value: score },
            ]
          : [{ label: 'Mode', value: 'Local Canvas' }]
      }
    >
      {phase === 'ready' ? (
        <GameReadyScreen
          heading="Pick a drawing mode"
          description="Draw locally with a friend (pass the device to guess) or enjoy a calm solo sketch prompt."
          controlsHint={meta.controlsHint}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'No need to be a master artist — simple shapes make the funniest guesses!',
          }}
          options={
            <div className="space-y-3 flex flex-col items-center">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setPlayMode('local-2p')}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                    playMode === 'local-2p'
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  Local 2-Player (3 Rounds)
                </button>
                <button
                  type="button"
                  onClick={() => setPlayMode('solo')}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                    playMode === 'solo'
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  Solo Sketch
                </button>
              </div>
              <p className="inline-flex items-start gap-1.5 text-xs text-[var(--text-muted)] max-w-md text-left">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{ONLINE_ROOM_AVAILABILITY.reason}</span>
              </p>
            </div>
          }
          startLabel={playMode === 'solo' ? 'Start Sketch' : 'Start Pass & Guess'}
          onStart={() => startSession(playMode)}
        />
      ) : phase === 'done' ? (
        <GameResultScreen
          outcome="completed"
          title={playMode === 'solo' ? 'Sketch Saved for Today!' : 'All Rounds Complete!'}
          summary={
            playMode === 'solo'
              ? `You sketched “${currentPrompt?.word}” using ${strokeCount} strokes.`
              : `Guessed ${roundsWon} of ${promptQueue.length} secret prompts together.`
          }
          stats={[
            { label: 'Score', value: score },
            ...(playMode === 'local-2p'
              ? [{ label: 'Guessed', value: `${roundsWon}/${promptQueue.length}` }]
              : [{ label: 'Strokes', value: strokeCount }]),
          ]}
          xpEarned={playMode === 'solo' ? 20 : 16 + roundsWon * 5}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: 'That sketchbook energy made my day!',
          }}
          onPlayAgain={() => startSession(playMode)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : phase === 'handoff' ? (
        <div className="py-10 px-4 rounded-2xl atmiya-card-subtle text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] flex items-center justify-center mx-auto">
            <EyeOff className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Sketch hidden — ready to pass!
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Hand the device to the guesser, then tap below to reveal only the drawing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPhase('guessing')}
            className="h-11 px-6 rounded-xl atmiya-btn-primary text-sm font-semibold cursor-pointer"
          >
            Start Guessing
          </button>
        </div>
      ) : phase === 'guessing' && currentPrompt ? (
        <div className="space-y-4">
          <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
            <span>
              Category: <strong className="text-[var(--text-primary)]">{currentPrompt.category}</strong>
            </span>
            <span className="font-mono tracking-widest font-semibold text-[var(--accent-ink)]">
              {maskDrawPrompt(currentPrompt.word, guessHintShown)}
            </span>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[#fffcf7]">
            {savedDataUrl && (
              <img
                src={savedDataUrl}
                alt="Player drawing to guess"
                className="w-full h-auto max-h-[340px] object-contain mx-auto block"
              />
            )}
          </div>

          <form onSubmit={handleGuessSubmit} className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={guessInput}
                onChange={(e) => {
                  setGuessInput(e.target.value);
                  setGuessFeedback('none');
                }}
                placeholder="Enter your guess..."
                aria-label="Enter your guess"
                autoFocus
                className="flex-1 h-12 px-4 rounded-xl atmiya-input text-sm font-semibold"
              />
              <button
                type="submit"
                disabled={!guessInput.trim()}
                className="h-12 px-6 rounded-xl atmiya-btn-primary text-sm font-semibold cursor-pointer"
              >
                Guess
              </button>
            </div>
            {guessFeedback === 'wrong' && (
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                Not that word — look closer or reveal the first letter!
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={guessHintShown}
                onClick={() => setGuessHintShown(true)}
                className="font-semibold text-[var(--accent-ink)] hover:opacity-80 disabled:opacity-45 cursor-pointer"
              >
                {guessHintShown ? 'First letter revealed' : 'Reveal first letter (−15 pts)'}
              </button>
              <button
                type="button"
                onClick={() => advanceOrEndRound(false)}
                className="font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Skip round
              </button>
            </div>
          </form>
        </div>
      ) : (
        currentPrompt && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Draw:{' '}
                <strong className="text-[var(--text-primary)] text-base">
                  {currentPrompt.word}
                </strong>
                <span className="text-[var(--text-muted)]"> · {currentPrompt.category}</span>
              </div>
              <button
                type="button"
                onClick={finishDrawing}
                disabled={strokeCount === 0}
                className="h-10 px-5 rounded-xl atmiya-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
              >
                {playMode === 'solo' ? 'Finish Sketch' : 'Done — Pass to Guesser'}
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[#fffcf7] touch-none">
              <canvas
                ref={canvasRef}
                width={760}
                height={420}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                aria-label="Drawing canvas"
                className="w-full h-[290px] sm:h-[340px] block cursor-crosshair"
              />
            </div>

            {/* Drawing tools */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {INK_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`${c.label} brush`}
                    aria-pressed={!isEraser && brushColor === c.hex}
                    onClick={() => {
                      setIsEraser(false);
                      setBrushColor(c.hex);
                    }}
                    className={`w-8 h-8 rounded-full border-2 cursor-pointer transition ${
                      !isEraser && brushColor === c.hex
                        ? 'scale-110 border-[var(--text-primary)]'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setIsEraser((v) => !v)}
                  aria-pressed={isEraser}
                  className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                    isEraser
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-ink)]'
                      : 'atmiya-btn-secondary'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Eraser</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>Size</span>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-20 accent-[#8e4a62]"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={strokeCount === 0}
                  className="h-9 px-3 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={strokeCount === 0}
                  className="h-9 px-3 rounded-xl atmiya-btn-secondary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </GameLayout>
  );
};
