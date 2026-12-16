import { Pressable, Text } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { pressFeedback } from '@/components/ui/press-feedback';

export function Disclosure({ label, expanded, onPress }: { label: string; expanded: boolean; onPress(): void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded }}
    onPress={onPress} className={`min-h-11 flex-1 flex-row items-center gap-1 px-2 ${pressFeedback}`}>
    <Icon name={expanded ? 'chevron-down' : 'chevron-forward'} size={15} tone="muted" />
    <Text className="font-ui text-[13px] font-semibold text-mu">{label}</Text>
  </Pressable>;
}
