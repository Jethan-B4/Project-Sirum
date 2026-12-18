import { useCallback } from 'react';
import { SettingKeys } from '@/lib/settingsKeys';
import { translate } from '@/lib/translations';
import { useSetting } from './SettingsProvider';

export function useTranslate() {
  const language = useSetting(SettingKeys.language);
  return useCallback((label: string) => translate(language, label), [language]);
}
