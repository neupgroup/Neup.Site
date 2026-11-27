'use client';

import type { KeyboardEvent, ReactNode } from 'react';
import { cn } from '@neup/core/utils';

type TokenProps = {
  label: string;
  onClick?: () => void;
  isSelected?: boolean;
  className?: string;
  'aria-label'?: string;
  preIcon?: ReactNode;
  postAction?: ReactNode;
};

/* Renders an accessible selectable pill with optional leading and trailing content. */
export function Token({
  label,
  onClick,
  isSelected = false,
  className,
  'aria-label': ariaLabel,
  preIcon,
  postAction,
}: TokenProps) {
  /* Supports keyboard activation for the selectable pill. */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !onClick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick();
    }
  }

  return (
    <div
      role="button"
      tabIndex={onClick ? 0 : undefined}
      aria-label={ariaLabel}
      aria-pressed={onClick ? isSelected : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={cn(
        'inline-flex min-h-9 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors',
        isSelected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
        onClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2' : '',
        className,
      )}
    >
      {preIcon}
      <span>{label}</span>
      {postAction ? (
        <span onClick={(event) => event.stopPropagation()}>{postAction}</span>
      ) : null}
    </div>
  );
}
