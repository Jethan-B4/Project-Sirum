import { Image } from 'expo-image';
import { useAppTheme } from '@/theme/ThemeProvider';

const illustrations = {
  library: require('@/assets/images/states/empty-library.png'),
  history: require('@/assets/images/states/empty-history.png'),
  search: require('@/assets/images/states/no-search-results.png'),
  missing: require('@/assets/images/states/missing-local-file.png'),
  offline: require('@/assets/images/onboarding/offline-reading.png'),
  sync: require('@/assets/images/onboarding/optional-sync.png'),
};

/** Decorative artwork paired with a live heading or status message. */
export function SirumIllustration({ name, size = 112 }: { name: keyof typeof illustrations; size?: number }) {
  const { isDark } = useAppTheme();
  return <Image accessible={false} source={illustrations[name]} contentFit="contain"
    style={{ width: size, height: size, borderRadius: size / 5, backgroundColor: isDark ? '#E8F5E8' : 'transparent' }} />;
}

export function SirumWordmark() {
  const { isDark } = useAppTheme();
  return <Image accessible accessibilityLabel="Sirum" contentFit="contain"
    source={isDark ? require('@/assets/images/brand/wordmark-dark.png') : require('@/assets/images/brand/wordmark.png')}
    style={{ width: 144, height: 48 }} />;
}

export function SirumLogo() {
  const { isDark } = useAppTheme();
  return <Image accessible={false} contentFit="contain"
    source={isDark ? require('@/assets/images/brand/logo-dark.png') : require('@/assets/images/brand/logo.png')}
    style={{ width: 60, height: 60 }} />;
}
