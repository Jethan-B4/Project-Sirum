import { useCallback } from 'react';
import { translate } from '@/lib/translations';
import { useDisplaySettings } from './SettingsProvider';

export function useTranslate() {
  const language = useDisplaySettings().language;
  return useCallback((label: string) => translate(language, label), [language]);
}
