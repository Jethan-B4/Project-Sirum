import { useChrome } from '@/components/chrome/app-bar';
import { IconButton } from '@/components/ui/icon';
import { PrimaryButton } from '@/components/ui/controls';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { useSettings } from '@/features/settings/SettingsProvider';
import { SettingKeys } from '@/lib/settingsKeys';

export function ClearPlacements({ compact }: { compact?: boolean }) {
  const { get, setMany } = useSettings();
  const { toast } = useChrome();
  const confirm = useConfirmation();
  if (!get(SettingKeys.libraryPlacements).length) return null;
  const label = 'Refresh order and clear placements';
  const clear = () => confirm('Clear manual placements?', 'All books will follow the current sort order. Your custom positions will be lost.',
      'Clear placements', () => setMany({ [SettingKeys.libraryPlacements]: [], [SettingKeys.libraryPlacementBasis]: '' })
        .catch(() => toast('Could not clear manual placements.')), true);
  return compact ? <IconButton icon="refresh-outline" label={label} onPress={clear} /> :
    <PrimaryButton ghost label={label} onPress={clear} />;
}

export function useForgetScanFolder() {
  const confirm = useConfirmation();
  return (forget: () => void) => confirm('Forget the scan folder?',
    'You will need to choose a folder for the next scan. Books already in your library stay linked.', 'Forget folder', forget);
}
