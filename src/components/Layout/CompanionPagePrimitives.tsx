import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface SubpageBackdropProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Shared canvas container for History, Play Games, Mini-Games, and Settings.
 * Uses unified Light and Dark/Night surface tokens for consistent visual depth.
 */
export const SubpageBackdrop: React.FC<SubpageBackdropProps> = ({
  children,
  className = '',
}) => (
  <div
    className={`relative h-full w-full overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 ${className}`}
  >
    {/* Subtle warm ivory & dusty-rose ambient wash (Light mode only) */}
    <div
      aria-hidden="true"
      className="dark:hidden pointer-events-none fixed inset-0 z-0"
      style={{
        background:
          'radial-gradient(ellipse 62% 52% at 16% 12%, rgba(142, 74, 98, 0.065), transparent 58%), radial-gradient(ellipse 52% 48% at 86% 84%, rgba(181, 101, 77, 0.055), transparent 58%)',
      }}
    />
    {/* Subtle warm espresso & soft-plum ambient wash (Dark mode only) */}
    <div
      aria-hidden="true"
      className="hidden dark:block pointer-events-none fixed inset-0 z-0"
      style={{
        background:
          'radial-gradient(ellipse 60% 50% at 18% 12%, rgba(184, 108, 134, 0.11), transparent 58%), radial-gradient(ellipse 54% 48% at 84% 84%, rgba(207, 166, 96, 0.06), transparent 58%)',
      }}
    />
    <div className="relative z-10 min-h-full w-full flex flex-col">
      {children}
    </div>
  </div>
);

interface BackPillButtonProps {
  label?: string;
  onClick: () => void;
  className?: string;
}

export const BackPillButton: React.FC<BackPillButtonProps> = ({
  label = 'Back',
  onClick,
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`atmiya-glass-interactive inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-3.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${className}`}
  >
    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
    <span>{label}</span>
  </button>
);

interface PageHeadingProps {
  title: string;
  subtitle: string;
  align?: 'left' | 'center';
}

export const PageHeading: React.FC<PageHeadingProps> = ({
  title,
  subtitle,
  align = 'left',
}) => (
  <header className={align === 'center' ? 'text-center' : 'text-left'}>
    <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[var(--text-primary)] leading-tight [text-wrap:balance]">
      {title}
    </h1>
    <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed max-w-2xl">
      {subtitle}
    </p>
  </header>
);
