import React from 'react';

export const PEEPAL_LOGO_URL =
  '/assets/aistudio/ee4b1666-8e7a-4f00-826a-74ce27c553cd_09bf955e.jpeg';

interface PeepalLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

/**
 * Renders the gold Peepal leaf emblem cropped cleanly from the official uploaded logo.
 * Uses clip-path and mix-blend-lighten so the emblem integrates seamlessly on navy surfaces
 * without ever revealing the lower wordmark inside compact icon frames.
 */
export const PeepalLeafIcon: React.FC<{ className?: string }> = ({
  className = 'w-9 h-9',
}) => (
  <span
    className={`relative inline-block overflow-hidden shrink-0 ${className}`}
    aria-hidden="true"
  >
    <img
      src={PEEPAL_LOGO_URL}
      alt="Peepal Elevators emblem"
      draggable={false}
      style={{
        position: 'absolute',
        width: '175%',
        height: '175%',
        maxWidth: 'none',
        left: '50%',
        top: '-15.5%',
        transform: 'translateX(-50%)',
        clipPath: 'inset(10% 20% 36% 20%)',
      }}
      className="pointer-events-none select-none mix-blend-lighten"
    />
  </span>
);

export const PeepalLogo: React.FC<PeepalLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  // Large lockup (sign-in & loading screens): show the full official uploaded logo uncropped.
  if (size === 'lg') {
    return (
      <div className={`inline-flex flex-col items-center shrink-0 ${className}`}>
        <div className="w-36 h-36 sm:w-40 sm:h-40 rounded-[14px] overflow-hidden border border-[rgba(242,195,110,0.28)] bg-[#00145C]">
          <img
            src={PEEPAL_LOGO_URL}
            alt="Peepal Elevators logo"
            draggable={false}
            className="w-full h-full object-contain select-none"
          />
        </div>
        {showWordmark && (
          <span className="text-[#F2C36E] text-[11px] font-medium tracking-[0.34em] uppercase mt-2.5 whitespace-nowrap">
            SERVICE DESK
          </span>
        )}
      </div>
    );
  }

  const iconSize = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';
  const titleSize =
    size === 'sm' ? 'text-[17px] tracking-[0.14em]' : 'text-[20px] tracking-[0.16em]';
  const subSize = 'text-[9.5px] tracking-[0.28em]';

  return (
    <div className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
      <PeepalLeafIcon className={iconSize} />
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
