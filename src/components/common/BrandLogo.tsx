import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

const LOGO_SRC = '/assets/aistudio/WhatsApp_Image_2026-11-27_at_12.03.16_AM_ef5c43eb.jpeg';

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md' }) => {
  const dims =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : 'w-11 h-11 rounded-xl';

  return (
    <div
      className={`${dims} shrink-0 overflow-hidden bg-white border-2 border-slate-900 dark:border-amber-400/80 ring-1 ring-amber-400/80 shadow-[0_3px_10px_rgba(15,23,42,0.22)] p-0.5 flex items-center justify-center`}
    >
      <img
        src={LOGO_SRC}
        alt="DOMINOS PITTU Logo"
        className="w-full h-full object-contain rounded-[inherit]"
      />
    </div>
  );
};
