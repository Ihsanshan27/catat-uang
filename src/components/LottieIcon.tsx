import { useMemo } from 'react';
import { LottieLight } from 'lottie-react';
import { useTheme } from '../context/ThemeContext';
import {
  buildEmptyLedgerLottie,
  buildLoadingBarsLottie,
  buildSuccessCheckLottie,
} from '../lib/lottieAnimations';

type LottiePreset = 'success' | 'empty' | 'loading';

interface LottieIconProps {
  preset: LottiePreset;
  size?: number;
  loop?: boolean;
  className?: string;
  onComplete?: () => void;
}

export function LottieIcon({
  preset,
  size = 80,
  loop,
  className = '',
  onComplete,
}: LottieIconProps) {
  const { theme } = useTheme();

  const animationData = useMemo(() => {
    // Matches Quiet Ledger tokens (Forest Pine + calm neutral)
    const accent: [number, number, number] =
      theme === 'dark' ? [0.29, 0.87, 0.5] : [0.08, 0.33, 0.18];
    const income: [number, number, number] =
      theme === 'dark' ? [0.29, 0.87, 0.5] : [0.08, 0.5, 0.24];
    const stroke: [number, number, number] =
      theme === 'dark' ? [0.64, 0.64, 0.61] : [0.55, 0.55, 0.52];

    switch (preset) {
      case 'success':
        return buildSuccessCheckLottie(income);
      case 'empty':
        return buildEmptyLedgerLottie(stroke, accent);
      case 'loading':
        return buildLoadingBarsLottie(accent);
    }
  }, [preset, theme]);

  const shouldLoop = loop ?? preset !== 'success';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <LottieLight
        src={animationData}
        loop={shouldLoop}
        autoplay
        subscriptions={onComplete ? { complete: () => onComplete() } : undefined}
        style={{ width: size, height: size }}
      />
    </div>
  );
}
