import React, { useState } from 'react';
import { BRAND_CONFIG } from '../config/brand';

interface BrandMarkProps {
  compact?: boolean;
  iconOnly?: boolean;
  sizePx?: number;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  compact = false,
  iconOnly = false,
  sizePx,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const px = sizePx ?? (compact ? 24 : 30);

  const iconEl =
    BRAND_CONFIG.logoAssetUrl && !imgFailed ? (
      <img
        src={BRAND_CONFIG.logoAssetUrl}
        alt={iconOnly ? `${BRAND_CONFIG.productName} ${BRAND_CONFIG.endorsement}` : ''}
        aria-hidden={iconOnly ? undefined : true}
        width={px}
        height={px}
        style={{ width: px, height: px }}
        className="object-contain shrink-0 select-none"
        onError={() => setImgFailed(true)}
      />
    ) : (
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        aria-hidden={iconOnly ? undefined : true}
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#0D1B3E" />
        <rect x="4" y="4" width="56" height="56" rx="11" fill="#1652F0" />
        <rect x="16" y="14" width="12" height="3" rx="1.5" fill="#E61E78" />
        <path d="M16 20h32v6H35v22h-6V26H16v-6z" fill="#FFFFFF" />
        <circle cx="45" cy="43" r="6" fill="#00D4E8" />
      </svg>
    );

  if (iconOnly) {
    return iconEl;
  }

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      {iconEl}
      <span className="font-display text-lg font-extrabold tracking-tight text-[#0D1B3E]">
        {BRAND_CONFIG.productName}
      </span>
    </span>
  );
};
