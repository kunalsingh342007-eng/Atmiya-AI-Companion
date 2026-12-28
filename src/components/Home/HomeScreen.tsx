import React, { useEffect, useRef, useState } from 'react';
import {
  AvatarEmotion,
  AvatarState,
  ChatMessage,
  CompanionLanguage,
  CompanionSettings,
  ConversationSession,
  MicPermissionStatus,
  UserProfile,
} from '../../types/companion';
import { CompanionRoom } from '../Room/CompanionRoom';
import { CompanionHUD } from '../HUD/CompanionHUD';
import { AvatarStage } from '../Avatar/AvatarStage';
import type { StageViewportInsets } from '../Avatar/RealisticAvatar';
import {
  AvatarControllerActions,
  AvatarControllerState,
  AvatarGesture,
} from '../Avatar/AvatarController';
import { DialoguePanel } from '../Dialogue/DialoguePanel';
import { InteractionBar } from './InteractionBar';
import { ConversationPanel } from './ConversationPanel';
import { CharacterPickerModal } from '../Avatar/CharacterSelector';
import {
  AvatarCharacterId,
  CharacterMotionSettings,
  resolveCharacterOrFallback,
} from '../Avatar/characterRegistry';
import { PanelRightOpen, PersonStanding, ScanFace, UserRound, X } from 'lucide-react';
import type { CameraPreset } from '../Avatar/AvatarController';

interface HomeScreenProps {
  settings: CompanionSettings;
  profile: UserProfile;
  conversations: ConversationSession[];
  activeConvId: string | null;
  avatarControllerState: AvatarControllerState;
  avatarControllerActions: AvatarControllerActions;
  avatarState: AvatarState;
  companionEmotion: AvatarEmotion;
  previewEmotion: AvatarEmotion | null;
  micPermission: MicPermissionStatus;
  isKeyConfigured: boolean;
  prefersReducedMotion: boolean;
  speechBubbleText: string | null;
  showFirstTimeHint: boolean;
  userTranscript: string;
  aiSpokenText: string;
  voiceError: string | null;
  chatError: string | null;
  isMicMuted: boolean;
  isThinking: boolean;
  isSpeaking: boolean;
  isChatDrawerOpen: boolean;
  sessionTitle: string;
  messages: ChatMessage[];
  onDismissBubble: () => void;
  onDismissHint: () => void;
  onToggleSidebar: () => void;
  onOpenHistoryTab: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onNewChat: () => void;
  onToggleSound: () => void;
  onToggleTheme: () => void;
  onChangeLanguage: (lang: CompanionLanguage) => void;
  onOpenSettings: () => void;
  onRevisitOnboarding?: () => void;
  onNavigatePlay: () => void;
  onNavigateWardrobe: () => void;
  onSendMessage: (text: string) => void;
  onRetryLastMessage: () => void;
  onDismissChatError?: () => void;
  onDismissVoiceError?: () => void;
  onToggleListen: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onEndCall: () => void;
  onRetryMic: () => void;
  onToggleChatDrawer: () => void;
  onQuickReaction: (
    emotion: AvatarEmotion,
    label: string,
    line: string,
    gesture?: AvatarGesture
  ) => void;
  draftText?: string;
  onDraftChange?: (text: string) => void;
  speakingMessageId?: string | null;
  onReplayMessage?: (msg: ChatMessage) => void;
  onSelectCharacter?: (characterId: AvatarCharacterId) => void;
  onUpdateCharacterMotionSettings?: (
    characterId: AvatarCharacterId,
    motionSettings: CharacterMotionSettings
  ) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  settings,
  profile,
  conversations,
  activeConvId,
  avatarControllerState,
  avatarControllerActions,
  avatarState,
  companionEmotion,
  previewEmotion,
  micPermission,
  isKeyConfigured,
  prefersReducedMotion,
  speechBubbleText,
  showFirstTimeHint,
  userTranscript,
  aiSpokenText,
  voiceError,
  chatError,
  isMicMuted,
  isThinking,
  isSpeaking,
  isChatDrawerOpen,
  sessionTitle,
  messages,
  onDismissBubble,
  onDismissHint,
  onToggleSidebar,
  onOpenHistoryTab,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onNewChat,
  onToggleSound,
  onToggleTheme,
  onChangeLanguage,
  onOpenSettings,
  onRevisitOnboarding,
  onNavigatePlay,
  onNavigateWardrobe,
  onSendMessage,
  onRetryLastMessage,
  onDismissChatError,
  onDismissVoiceError,
  onToggleListen,
  onToggleMute,
  onInterrupt,
  onEndCall,
  onRetryMic,
  onToggleChatDrawer,
  onQuickReaction,
  draftText,
  onDraftChange,
  speakingMessageId,
  onReplayMessage,
  onSelectCharacter,
  onUpdateCharacterMotionSettings,
}) => {
  const [isDesktopPanelOpen, setIsDesktopPanelOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1024;
  });
  const [isCharactersModalOpen, setIsCharactersModalOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'overview' | 'chat'>(() =>
    messages.length > 0 ? 'chat' : 'overview'
  );
  const topChromeRef = useRef<HTMLDivElement>(null);
  const interactionBarWrapRef = useRef<HTMLDivElement>(null);
  const composerBarRef = useRef<HTMLDivElement>(null);
  const [stageInsets, setStageInsets] = useState<StageViewportInsets>({ top: 56, bottom: 108 });

  // Measure only persistent floating chrome (top header, action row, resting composer bar)
  // so transient mic-permission/error/status banners never shrink or lift the avatar off the floor.
  useEffect(() => {
    const topEl = topChromeRef.current;
    const barEl = interactionBarWrapRef.current;
    const composerEl = composerBarRef.current;
    if (!topEl && !barEl && !composerEl) return;

    const measure = () => {
      const nextTop = Math.round(topEl?.getBoundingClientRect().height ?? 0);
      const barH = Math.round(barEl?.getBoundingClientRect().height ?? 0);
      const composerH = Math.round(composerEl?.getBoundingClientRect().height ?? 0);
      // Include modest bottom safe padding beneath the resting composer pill (~12–16px)
      const composerSection = composerEl?.closest('section');
      const sectionPadBottom =
        composerSection && typeof window !== 'undefined'
          ? Math.round(parseFloat(window.getComputedStyle(composerSection).paddingBottom) || 0)
          : 12;
      const nextBottom = Math.max(88, barH + composerH + sectionPadBottom);
      setStageInsets((prev) =>
        Math.abs(prev.top - nextTop) <= 1 && Math.abs(prev.bottom - nextBottom) <= 1
          ? prev
          : { top: nextTop, bottom: nextBottom }
      );
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    if (topEl) observer.observe(topEl);
    if (barEl) observer.observe(barEl);
    if (composerEl) observer.observe(composerEl);
    return () => observer.disconnect();
  }, []);

  // Auto-focus chat tab when a conversation starts or errors appear
  useEffect(() => {
    if (messages.length > 0 || isThinking || chatError) {
      setPanelTab('chat');
    }
  }, [messages.length, isThinking, chatError]);

  const activeCharacter = resolveCharacterOrFallback(
    settings.avatarConfig.selectedCharacterId,
    settings.avatarConfig.glbModelPath
  );
  const companionName = settings.avatarConfig.personaName?.trim() || activeCharacter.name;
  const hasFloatingStatusStrip =
    avatarState === 'listening' ||
    avatarState === 'preparing_audio' ||
    isThinking ||
    isSpeaking ||
    Boolean(chatError) ||
    Boolean(voiceError) ||
    micPermission === 'denied';

  return (
    <div className="flex flex-col md:flex-row h-full w-full overflow-hidden">
      {/* Main Central 3D Companion Stage */}
      <div className="flex-1 min-w-0 min-h-0 h-full relative">
        <CompanionRoom
          roomConfig={settings.roomConfig}
          avatarState={avatarState}
          prefersReducedMotion={prefersReducedMotion}
        >
          {/* Full-bleed 3D Avatar Stage */}
          <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
            <AvatarStage
              settings={settings}
              controller={avatarControllerState}
              actions={avatarControllerActions}
              stageInsets={stageInsets}
              onOpenCustomize={onNavigateWardrobe}
            />
          </div>

          {/* Floating UI Overlay Layer */}
          <div className="relative z-20 flex flex-col h-full w-full justify-between pointer-events-none">
            {/* Top Bar */}
            <div ref={topChromeRef} className="pointer-events-auto shrink-0">
              <CompanionHUD
                settings={settings}
                profile={profile}
                avatarState={avatarState}
                unifiedState={avatarControllerState.unifiedState}
                emotion={previewEmotion ?? companionEmotion}
                micPermission={micPermission}
                isMicMuted={isMicMuted}
                isKeyConfigured={isKeyConfigured}
                onToggleSidebar={onToggleSidebar}
                onOpenHistoryTab={onOpenHistoryTab}
                onToggleSound={onToggleSound}
                onToggleTheme={onToggleTheme}
                onChangeLanguage={onChangeLanguage}
                activeCharacterName={activeCharacter.name}
                onOpenCharacters={
                  onSelectCharacter ? () => setIsCharactersModalOpen(true) : undefined
                }
                onOpenSettings={onOpenSettings}
                onRevisitOnboarding={onRevisitOnboarding}
              />
            </div>

            {/* Middle Floating Overlays: Camera View Stickers, Right Panel Launcher & Speech Bubble */}
            <div className="relative flex-1 min-h-0 w-full pointer-events-none">
              {!isDesktopPanelOpen && (
                <button
                  type="button"
                  onClick={() => setIsDesktopPanelOpen(true)}
                  aria-expanded={false}
                  aria-label={`Open workspace and chat with ${companionName}`}
                  title="Open Workspace & Chat"
                  className="pointer-events-auto hidden lg:inline-flex items-center gap-2 absolute right-4 top-3 z-20 px-3.5 py-2 rounded-full atmiya-glass-interactive text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                >
                  <PanelRightOpen className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span>Workspace &amp; Chat</span>
                  {messages.length > 0 && (
                    <span className="tabular-nums text-[11px] text-[var(--accent-ink)]">
                      · {messages.length}
                    </span>
                  )}
                </button>
              )}

              {/* Floating Circular Camera View Stickers (Right edge, clear of face/body & chrome) */}
              {avatarControllerActions.onChangeCameraPreset && (
                <div
                  role="group"
                  aria-label="Character camera view controls"
                  className="pointer-events-auto absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2 [@media(max-height:460px)]:flex-row [@media(max-height:460px)]:top-2 [@media(max-height:460px)]:translate-y-0 [@media(max-height:460px)]:right-2"
                >
                  {(
                    [
                      {
                        id: 'full-body' as CameraPreset,
                        label: 'Full-body view',
                        shortLabel: 'Full',
                        icon: PersonStanding,
                      },
                      {
                        id: 'upper-body' as CameraPreset,
                        label: 'Upper-body view',
                        shortLabel: 'Upper',
                        icon: UserRound,
                      },
                      {
                        id: 'close-up' as CameraPreset,
                        label: 'Close-up face view',
                        shortLabel: 'Face',
                        icon: ScanFace,
                      },
                    ] as const
                  ).map((view) => {
                    const Icon = view.icon;
                    const active = avatarControllerState.cameraPreset === view.id;
                    return (
                      <button
                        key={view.id}
                        type="button"
                        onClick={() => {
                          avatarControllerActions.onChangeCameraPreset?.(view.id);
                        }}
                        aria-pressed={active}
                        aria-label={view.label}
                        title={view.label}
                        className={`group relative h-10 w-10 sm:h-11 sm:w-11 max-[359px]:h-9 max-[359px]:w-9 rounded-full inline-flex items-center justify-center cursor-pointer transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                          active
                            ? 'bg-[var(--accent-primary)] text-white shadow-md ring-2 ring-[var(--accent-border)] scale-105'
                            : 'atmiya-glass-interactive text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px] sm:w-5 sm:h-5 max-[359px]:w-4 max-[359px]:h-4 shrink-0" aria-hidden="true" />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none hidden lg:block absolute right-full mr-2.5 px-2.5 py-1 rounded-lg bg-[var(--glass-bg-strong)] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap shadow-sm opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150"
                        >
                          {view.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Frosted Greeting / Reply Bubble */}
              {speechBubbleText && (
                <div
                  className={`pointer-events-none absolute ${
                    hasFloatingStatusStrip ? 'bottom-14' : 'bottom-2'
                  } inset-x-0 md:inset-auto ${
                    !isDesktopPanelOpen ? 'md:top-14' : 'md:top-3'
                  } md:right-4 lg:right-6 z-20 flex justify-center md:justify-end px-3 md:px-0 atmiya-blur-fade`}
                >
                  <div className="pointer-events-auto relative max-w-[min(310px,calc(100vw-1.5rem))] rounded-2xl atmiya-glass-strong text-[var(--text-primary)] px-3.5 py-2 sm:px-4 sm:py-3 text-xs sm:text-[13px] font-medium flex items-start gap-2">
                    <span className="leading-snug flex-1 min-w-0 break-words">{speechBubbleText}</span>
                    <button
                      type="button"
                      onClick={onDismissBubble}
                      aria-label="Dismiss speech bubble"
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 -mr-1 -mt-0.5 rounded-lg cursor-pointer shrink-0 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {showFirstTimeHint && !speechBubbleText && !hasFloatingStatusStrip && (
                <div className="pointer-events-none absolute bottom-2 inset-x-0 z-20 flex justify-center px-3 atmiya-blur-fade">
                  <div className="pointer-events-auto rounded-full atmiya-glass-strong text-[var(--text-primary)] px-3.5 py-1.5 text-[11px] font-medium flex items-center gap-2 max-w-[calc(100vw-1.5rem)]">
                    <span>Tap {companionName} to greet, or talk &amp; message below</span>
                    <button
                      type="button"
                      onClick={onDismissHint}
                      aria-label="Dismiss hint"
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer rounded transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Controls + Voice/Text Composer */}
            <div className="w-full shrink-0 flex flex-col items-center pointer-events-none">
              <div ref={interactionBarWrapRef} className="w-full flex justify-center">
                <InteractionBar
                  avatarState={avatarState}
                  onTalk={onToggleListen}
                  onQuickReaction={onQuickReaction}
                />
              </div>

              <DialoguePanel
                avatarState={avatarState}
                personaName={settings.avatarConfig.personaName}
                userTranscript={userTranscript}
                aiSpokenText={aiSpokenText}
                voiceError={voiceError}
                chatError={chatError}
                micPermission={micPermission}
                isMicMuted={isMicMuted}
                isThinking={isThinking}
                isSpeaking={isSpeaking}
                audioLevel={avatarControllerState.audioLevel}
                isChatDrawerOpen={isChatDrawerOpen}
                unreadCount={messages.length}
                language={settings.language}
                onSendMessage={(text) => {
                  setPanelTab('chat');
                  onSendMessage(text);
                }}
                onRetryLastMessage={onRetryLastMessage}
                onDismissChatError={onDismissChatError}
                onDismissVoiceError={onDismissVoiceError}
                onToggleListen={onToggleListen}
                onInterrupt={onInterrupt}
                onEndCall={onEndCall}
                onRetryMic={onRetryMic}
                onToggleChatDrawer={onToggleChatDrawer}
                onChangeLanguage={onChangeLanguage}
                draftText={draftText}
                onDraftChange={onDraftChange}
                composerRef={composerBarRef}
              />
            </div>
          </div>
        </CompanionRoom>
      </div>

      {/* Desktop Collapsible Right-Side Companion Workspace (Recent + Quick Actions + Chat) */}
      <ConversationPanel
        sessionTitle={sessionTitle}
        activeConvId={activeConvId}
        conversations={conversations}
        messages={messages}
        settings={settings}
        chatError={chatError}
        isThinking={isThinking}
        isCollapsed={!isDesktopPanelOpen}
        activePanelTab={panelTab}
        onChangePanelTab={setPanelTab}
        onToggleCollapse={() => setIsDesktopPanelOpen((v) => !v)}
        onNewChat={onNewChat}
        onSelectConversation={onSelectConversation}
        onRenameConversation={onRenameConversation}
        onDeleteConversation={onDeleteConversation}
        onOpenAllHistory={onOpenHistoryTab}
        onTalk={onToggleListen}
        onOpenPlay={onNavigatePlay}
        onOpenSettings={onOpenSettings}
        onSendMessage={onSendMessage}
        onRetryLastMessage={onRetryLastMessage}
        onDismissChatError={onDismissChatError}
        speakingMessageId={speakingMessageId}
        onReplayMessage={onReplayMessage}
        prefersReducedMotion={prefersReducedMotion}
      />

      {onSelectCharacter && (
        <CharacterPickerModal
          isOpen={isCharactersModalOpen}
          onClose={() => setIsCharactersModalOpen(false)}
          selectedCharacterId={settings.avatarConfig.selectedCharacterId}
          glbModelPath={settings.avatarConfig.glbModelPath}
          glbInspection={avatarControllerState.glbInspection}
          previewEmotion={previewEmotion}
          onSelectCharacter={(id) => {
            onSelectCharacter(id);
          }}
          onSelectPreviewEmotion={avatarControllerActions.onSelectPreviewEmotion}
          onPreviewGreeting={() => {
            setIsCharactersModalOpen(false);
            onQuickReaction(
              'happy',
              'Greeted companion',
              'Namaste! Great to see you.',
              'wave'
            );
          }}
          onPreviewSpeaking={() => {
            setIsCharactersModalOpen(false);
            onQuickReaction(
              'talking',
              'Previewed speaking animation',
              'Hi there! My mouth and expressions move smoothly when I speak.',
              'nod'
            );
          }}
          onOpenCustomize={() => {
            setIsCharactersModalOpen(false);
            onNavigateWardrobe();
          }}
        />
      )}
    </div>
  );
};
