import { useMemo } from 'react';
import { SettingKeys } from '@/lib/settingsKeys';
import { useSettings } from './SettingsProvider';

export function useDates() {
  const { get } = useSettings();
  const language = get(SettingKeys.language);
  const date = get(SettingKeys.dateFormat);
  const time = get(SettingKeys.timeFormat);
  return useMemo(() => {
    const locale = date === 'day' ? 'en-GB' : date === 'month' ? 'en-US' : language === 'en' ? undefined : language;
    const dateOnly = new Intl.DateTimeFormat(locale, { year: 'numeric', day: 'numeric', month: 'short' });
    const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit',
      ...(time !== 'system' && { hourCycle: time === '24' ? 'h23' as const : 'h12' as const }) });
    return (input: string | number, withTime = true) => {
      const value = new Date(input);
      if (!Number.isFinite(value.getTime())) return 'Unknown date';
      return dateOnly.format(value) + (withTime ? ' · ' + clock.format(value) : '');
    };
  }, [date, time, language]);
}
