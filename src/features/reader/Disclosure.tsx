import { Text } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { useTranslate } from '@/features/settings/useTranslate';

export function NoteDisclosure({ expanded, onPress }: { expanded: boolean; onPress(): void }) {
  const t = useTranslate();
  return <RippleButton accessibilityRole="button" accessibilityLabel={t(expanded ? 'Hide note' : 'Show note')}
    accessibilityState={{ expanded }} onPress={onPress} className="min-h-11 min-w-11 flex-row items-center justify-end gap-1 px-1">
    <Text className="font-ui text-[13px] font-semibold text-mu">{t('Note')}</Text>
    <Icon name={expanded ? 'chevron-down' : 'chevron-forward'} size={15} tone="muted" />
  </RippleButton>;
}
