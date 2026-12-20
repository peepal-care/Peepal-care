import React from 'react';

interface PeepalLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export const PeepalLeafIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Peepal leaf gold outline with classic pointed apex and heart-like base */}
    <path
      d="M32 6C30.5 14 14 21 12 36C10.5 47 20 53 32 51C44 53 53.5 47 52 36C50 21 33.5 14 32 6Z"
      stroke="#F2C36E"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Stem */}
    <path
      d="M32 51V59"
      stroke="#F2C36E"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Centre vein */}
    <path
      d="M32 14V51"
      stroke="#F2C36E"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeOpacity="0.85"
    />
    {/* Left side veins */}
    <path
      d="M32 28C27 27 22 28.5 18 31.5"
      stroke="#F2C36E"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeOpacity="0.7"
    />
    <path
      d="M32 37C26.5 36.5 21 38 16.5 41.5"
      stroke="#F2C36E"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeOpacity="0.7"
    />
    <path
      d="M32 45C27.5 45 23.5 46 20 48.5"
      stroke="#F2C36E"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeOpacity="0.6"
    />
    {/* Right side veins */}
    <path
      d="M32 28C37 27 42 28.5 46 31.5"
      stroke="#F2C36E"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeOpacity="0.7"
    />
    <path
      d="M32 37C37.5 36.5 43 38 47.5 41.5"
      stroke="#F2C36E"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeOpacity="0.7"
    />
    <path
      d="M32 45C36.5 45 40.5 46 44 48.5"
      stroke="#F2C36E"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeOpacity="0.6"
    />
    {/* Two small upward lift arrows inside the leaf */}
    <path
      d="M25 32.5L25 23.5M25 23.5L22.2 26.3M25 23.5L27.8 26.3"
      stroke="#F2C36E"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M39 39.5L39 30.5M39 30.5L36.2 33.3M39 30.5L41.8 33.3"
      stroke="#F2C36E"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const PeepalLogo: React.FC<PeepalLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-9 h-9';
  const titleSize =
    size === 'sm'
      ? 'text-[17px] tracking-[0.14em]'
      : size === 'lg'
        ? 'text-[30px] tracking-[0.18em]'
        : 'text-[20px] tracking-[0.16em]';
  const subSize = size === 'lg' ? 'text-[11px] tracking-[0.34em]' : 'text-[9.5px] tracking-[0.28em]';

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <PeepalLeafIcon className={`${iconSize} shrink-0`} />
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-display font-bold text-[#F4EEDF] whitespace-nowrap ${titleSize}`}
          >
            PEEPAL
          </span>
          <span
            className={`text-[#F2C36E] font-medium whitespace-nowrap mt-0.5 uppercase ${subSize}`}
          >
            SERVICE DESK
          </span>
        </div>
      )}
    </div>
  );
};
