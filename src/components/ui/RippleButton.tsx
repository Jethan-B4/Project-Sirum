import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { useAppTheme } from '@/theme/ThemeProvider';

/** Android tracks the touch hotspot, including a hold. Preserve the original hit area. */
export function RippleButton({ className, ...props }: ComponentProps<typeof Pressable>) {
  const { accent } = useAppTheme();
  return <Pressable android_ripple={{ color: accent.hex + '38', borderless: false, foreground: true }}
    className={`overflow-hidden active:opacity-80 ${className ?? ''}`} {...props} />;
}
