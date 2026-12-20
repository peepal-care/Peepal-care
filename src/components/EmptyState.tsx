import React from 'react';
import { PeepalLeafIcon } from './PeepalLogo';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  disabled = false,
}) => (
  <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.25)]">
    <div className="w-16 h-16 rounded-full bg-[#001A80] border border-[rgba(242,195,110,0.25)] flex items-center justify-center mb-5">
      <PeepalLeafIcon className="w-10 h-10 opacity-90" />
    </div>
    <h3 className="font-display text-2xl font-bold text-[#F4EEDF] mb-2">{title}</h3>
    <p className="text-sm text-[#B9C1DC] max-w-md mb-6 leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        disabled={disabled}
        className="min-h-[44px] px-6 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
