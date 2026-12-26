import { useTranslate } from '@/features/settings/useTranslate';
import { Alert, Platform } from 'react-native';

/** Only the positive action runs the task. Android Back and outside taps cancel. */
export function useConfirmation() {
  const t = useTranslate();
  return (title: string, message: string, action: string, onConfirm: () => void, destructive = false) => {
    if (Platform.OS === 'web') {
      if (window.confirm(t(title) + '\n\n' + t(message))) onConfirm();
      return;
    }
    Alert.alert(t(title), t(message), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t(action), style: destructive ? 'destructive' : 'default', onPress: onConfirm },
    ], { cancelable: true });
  };
}
