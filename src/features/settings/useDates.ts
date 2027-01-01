import { useDisplaySettings } from './SettingsProvider';

export function useDates() {
  return useDisplaySettings().formatDate;
}
