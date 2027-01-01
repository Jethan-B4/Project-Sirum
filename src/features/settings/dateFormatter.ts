import type { SettingValues } from '@/lib/settingsKeys';

// Share one pair of native formatters per set of preferences, created only on first use.
export function createDateFormatter(language: SettingValues['device.language'],
  date: SettingValues['device.dateFormat'], time: SettingValues['device.timeFormat']) {
  const locale = date === 'day' ? 'en-GB' : date === 'month' ? 'en-US' : language === 'en' ? undefined : language;
  let dateOnly: Intl.DateTimeFormat | undefined;
  let clock: Intl.DateTimeFormat | undefined;
  return (input: string | number, withTime = true) => {
    const value = new Date(input);
    if (!Number.isFinite(value.getTime())) return 'Unknown date';
    dateOnly ??= new Intl.DateTimeFormat(locale, { year: 'numeric', day: 'numeric', month: 'short' });
    if (!withTime) return dateOnly.format(value);
    clock ??= new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit',
      ...(time !== 'system' && { hourCycle: time === '24' ? 'h23' as const : 'h12' as const }) });
    return dateOnly.format(value) + ' · ' + clock.format(value);
  };
}
