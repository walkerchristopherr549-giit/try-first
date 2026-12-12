import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
  showFallback?: boolean;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'secondary',
  showFallback = false,
  label,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState<'ios' | 'android' | null>(null);

  if (isInstalled) return null;

  const buttonClass = `inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
    variant === 'primary'
      ? 'bg-[#1652F0] hover:bg-[#0F3EC2] text-white'
      : 'border border-[#DCE4F2] bg-white hover:border-[#1652F0] text-[#0D1B3E]'
  }`;
  const iconClass = variant === 'primary' ? 'w-4 h-4 text-white' : 'w-4 h-4 text-[#1652F0]';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClass}>
        <Download className={iconClass} aria-hidden="true" />
        {label ?? (isAndroid ? 'Install on Android' : 'Install App')}
      </button>
    );
  }

  if (isIOS || isAndroid || showFallback) {
    const targetPlatform: 'ios' | 'android' = isIOS ? 'ios' : 'android';
    const buttonLabel =
      label ?? (isIOS ? 'Install on iPhone' : isAndroid ? 'Install on Android' : 'Install on Phone');

    return (
      <>
        <button type="button" onClick={() => setShowGuide(targetPlatform)} className={buttonClass}>
          <Download className={iconClass} aria-hidden="true" />
          {buttonLabel}
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1B3E]/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="phone-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-[#DCE4F2] p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 id="phone-install-title" className="font-display text-lg font-bold text-[#0D1B3E]">
                  {showGuide === 'ios' ? 'Install on iPhone or iPad' : 'Install on Android'}
                </h3>
                <div className="inline-flex rounded-lg border border-[#DCE4F2] bg-[#F6F8FC] p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setShowGuide('android')}
                    className={`px-2 py-1 rounded-md cursor-pointer ${
                      showGuide === 'android' ? 'bg-white text-[#1652F0] shadow-2xs' : 'text-[#42527A]'
                    }`}
                  >
                    Android
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGuide('ios')}
                    className={`px-2 py-1 rounded-md cursor-pointer ${
                      showGuide === 'ios' ? 'bg-white text-[#1652F0] shadow-2xs' : 'text-[#42527A]'
                    }`}
                  >
                    iOS
                  </button>
                </div>
              </div>

              {showGuide === 'ios' ? (
                <ol className="space-y-2 text-sm text-[#42527A] list-decimal list-inside leading-relaxed">
                  <li>Open this page in <strong>Safari</strong> on your iPhone or iPad.</li>
                  <li>Tap the <strong>Share</strong> icon (square with arrow pointing up).</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
                  <li>Use the Link Guard tab to add the 1-tap iPhone Share Sheet shortcut.</li>
                </ol>
              ) : (
                <ol className="space-y-2 text-sm text-[#42527A] list-decimal list-inside leading-relaxed">
                  <li>Open this page in <strong>Chrome</strong>, <strong>Edge</strong>, or <strong>Samsung Internet</strong>.</li>
                  <li>Tap the browser menu (<strong>⋮</strong>) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Once installed, tap <strong>Share → TryFirst</strong> from WhatsApp, SMS, or Telegram to verify any link before opening it.</li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(null)}
                className="w-full min-h-[44px] rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
