import { openURL } from 'expo-linking';
import { RippleButton } from '@/components/ui/RippleButton';
import { Text } from 'react-native';
import { useChrome } from '@/components/chrome/app-bar';
import { Section } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';

const profile = 'https://github.com/Jethan-B4';
const repository = profile + '/Project-Sirum';
const links = [
  ['JB Barcenas on GitHub', profile],
  ['Source code and contributions', repository],
  ['Report an issue or suggest a feature', repository + '/issues'],
  ['Download Android releases', repository + '/releases'],
] as const;

export function ProjectLinks() {
  const { toast } = useChrome();
  return <Section title="Developer and support" description="JB Barcenas develops Sirum in the Project Sirum repository on GitHub.">
    {links.map(([label, url]) => <RippleButton key={url} accessibilityRole="link" accessibilityLabel={label}
      onPress={() => void openURL(url).catch(() => toast('Could not open GitHub. Try again with a browser installed.'))}
      className="min-h-11 flex-row items-center gap-3 border-t border-line py-2">
      <Text className="flex-1 font-ui text-tx">{label}</Text><Icon name="open-outline" size={17} tone="accent" />
    </RippleButton>)}
  </Section>;
}
