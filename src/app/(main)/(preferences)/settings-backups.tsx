import { BackupSettings } from '@/features/settings/BackupSettings';
import { SettingsPage } from '@/features/settings/SettingsPage';

export default function Backups() {
  return <SettingsPage title="Backups"><BackupSettings /></SettingsPage>;
}
