import React, { useRef, useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { playGameSound } from '../../services/gameAudio';
import {
  COMPANION_STORIES,
  calculateQuestScore,
  type CompanionStory,
  type QuestChoice,
} from './gameLogic';
import { getGameById } from './gameRegistry';
import {
  CompanionLine,
  GameLayout,
  GameResultScreen,
  type SharedGameProps,
} from './GameLayout';

const meta = getGameById('companion-quest')!;

export const CompanionQuestGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  prefersReducedMotion,
  companionName,
  companionPortraitUrl,
  onComplete,
  onBackToHub,
  onReturnHome,
}) => {
  const [selectedStory, setSelectedStory] = useState<CompanionStory | null>(null);
  const [nodeId, setNodeId] = useState<string>('start');
  const [warmth, setWarmth] = useState(20);
  const [curiosity, setCuriosity] = useState(20);
  const [lastResponse, setLastResponse] = useState<string | null>(null);
  const completedRef = useRef(false);

  const startStory = (story: CompanionStory) => {
    completedRef.current = false;
    setSelectedStory(story);
    setNodeId(story.startNodeId);
    setWarmth(20);
    setCuriosity(20);
    setLastResponse(null);
    playGameSound('tap', soundEnabled);
  };

  const handleChoice = (choice: QuestChoice) => {
    if (!selectedStory) return;
    const nextWarmth = warmth + choice.warmthDelta;
    const nextCuriosity = curiosity + choice.curiosityDelta;
    setWarmth(nextWarmth);
    setCuriosity(nextCuriosity);
    setLastResponse(choice.response);
    setNodeId(choice.nextNodeId);
    playGameSound('match', soundEnabled);

    const nextNode = selectedStory.nodes[choice.nextNodeId];
    if (nextNode?.endingTitle && !completedRef.current) {
      completedRef.current = true;
      const finalScore = calculateQuestScore(nextWarmth, nextCuriosity);
      const xpReward = 22 + Math.min(14, Math.floor((nextWarmth + nextCuriosity) / 14));
      playGameSound('win', soundEnabled);
      onComplete({
        score: finalScore,
        xpReward,
        outcome: 'completed',
        mode: selectedStory.title,
      });
    }
  };

  const activeNode = selectedStory?.nodes[nodeId];
  const finalScore = calculateQuestScore(warmth, curiosity);

  return (
    <GameLayout
      title={meta.title}
      subtitle="Short slice-of-life adventures with Ātmiya where every choice shifts your ending."
      rules={meta.rules}
      controlsHint={meta.controlsHint}
      soundEnabled={soundEnabled}
      onRestart={selectedStory ? () => startStory(selectedStory) : undefined}
      onBackToHub={onBackToHub}
      hudItems={
        selectedStory
          ? [
              { label: 'Warmth', value: warmth, highlight: true },
              { label: 'Curiosity', value: curiosity },
            ]
          : [{ label: 'Stories', value: COMPANION_STORIES.length }]
      }
    >
      {!selectedStory ? (
        <div className="space-y-5">
          <div className="text-center py-2">
            <CompanionLine
              name={companionName}
              portraitUrl={companionPortraitUrl}
              line="Pick a short scene and we’ll see where our choices wander."
              centered
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {COMPANION_STORIES.map((story) => (
              <button
                key={story.id}
                type="button"
                onClick={() => startStory(story)}
                className="group p-5 rounded-2xl atmiya-card-interactive text-left flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      {story.duration}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-[var(--text-primary)] leading-snug">
                    {story.title}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {story.subtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                  <span>Begin story</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : activeNode?.endingTitle ? (
        <GameResultScreen
          outcome="completed"
          title={activeNode.endingTitle}
          summary={activeNode.text}
          stats={[
            { label: 'Score', value: finalScore },
            { label: 'Warmth', value: warmth },
            { label: 'Curiosity', value: curiosity },
          ]}
          xpEarned={22 + Math.min(14, Math.floor((warmth + curiosity) / 14))}
          prefersReducedMotion={prefersReducedMotion}
          companion={{
            name: companionName,
            portraitUrl: companionPortraitUrl,
            line: activeNode.endingSummary || 'Thank you for spending that quiet moment with me.',
          }}
          onPlayAgain={() => startStory(selectedStory)}
          onBackToHub={onBackToHub}
          onReturnHome={onReturnHome}
        />
      ) : (
        activeNode && (
          <div className="space-y-5">
            {lastResponse && (
              <p className="text-xs text-[var(--accent-ink)] italic px-1 leading-relaxed">
                {lastResponse}
              </p>
            )}

            <div className="rounded-2xl atmiya-card-subtle p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>
                  {selectedStory.title} · {activeNode.sceneTitle}
                </span>
                <span className="capitalize">Mood: {activeNode.emotion}</span>
              </div>

              <p className="text-sm sm:text-base text-[var(--text-primary)] leading-relaxed">
                {activeNode.text}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeNode.choices?.map((choice) => (
                <button
                  key={choice.label}
                  type="button"
                  onClick={() => handleChoice(choice)}
                  className="p-4 rounded-xl atmiya-card-interactive text-left text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="leading-snug">{choice.label}</span>
                  <ArrowRight className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                </button>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={() => setSelectedStory(null)}
                className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Choose a different story
              </button>
            </div>
          </div>
        )
      )}
    </GameLayout>
  );
};
