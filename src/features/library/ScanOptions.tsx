import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Chip, PrimaryButton } from '@/components/ui/controls';
import { RippleButton } from '@/components/ui/RippleButton';
import { useMotion } from '@/components/ui/useMotion';
import { useTranslate } from '@/features/settings/useTranslate';
import { documentFormats, type DocumentFormat } from '@/lib/settingsKeys';
import { useAppTheme } from '@/theme/ThemeProvider';
import { DeviceAccess, supportsDeviceScan } from './DeviceAccess';
import { toggleScanFormat } from './bookFormats';
import { MoreMenu, SelectionToolbar } from './SelectionTools';

export function ScanOptions({ types, onTypes, folder, onFolder, onScan, busy, children }: {
  types: DocumentFormat[]; onTypes(types: DocumentFormat[]): void;
  folder: boolean; onFolder(folder: boolean): void;
  onScan(): void; busy: boolean; children: ReactNode;
}) {
  const t = useTranslate();
  const { accent, colors } = useAppTheme();
  const { reduced } = useMotion();
  const [width, setWidth] = useState(0);
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const summary = types.length ? types.map(type => type.toUpperCase()).join(' · ') : t('All');

  return <View className="rounded-2xl border border-line bg-surface px-3.5 pb-3.5 mb-3">
    <SelectionToolbar>
      <View className="flex-row items-center gap-2">
        <Text className="flex-1 font-ui text-mu py-2" accessibilityLiveRegion="polite">
          {t('File types')} · {summary}
        </Text>
        {!busy && <MoreMenu>{close => <View className="px-4 py-2">
          <Text accessibilityRole="header" className="font-ui text-tx font-semibold text-base mb-3">{t('File types')}</Text>
          <View className="flex-row flex-wrap">
            <Chip label="All" selected={!types.length} onPress={() => onTypes([])} />
            {documentFormats.map(type => <Chip key={type} label={type.toUpperCase()}
              selected={types.includes(type)} onPress={() => onTypes(toggleScanFormat(types, type))} />)}
          </View>
          <View className="self-end"><PrimaryButton label="Done" ghost onPress={close} /></View>
        </View>}</MoreMenu>}
      </View>
    </SelectionToolbar>
    {supportsDeviceScan ? <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <View className="flex-row mb-3">
        {['Shared storage', 'Scan folder'].map((title, i) => {
          const selected = folder === (i === 1);
          return <RippleButton key={title} accessibilityRole="tab" accessibilityState={{ selected }}
            onPress={() => pager.current?.scrollTo({ x: width * i, animated: !reduced })}
            className="flex-1 items-center justify-center min-h-[48px] px-1 py-2 border-b-2"
            style={{ borderBottomColor: selected ? accent.hex : colors.ln }}>
            <Text className="font-ui font-semibold text-center" style={{ color: selected ? colors.tx : colors.mu }}>
              {t(title)}
            </Text>
          </RippleButton>;
        })}
      </View>
      {width > 0 && <ScrollView key={width} ref={pager} horizontal pagingEnabled nestedScrollEnabled
        showsHorizontalScrollIndicator={false} contentOffset={{ x: folder ? width : 0, y: 0 }}
        scrollEventThrottle={32} onScroll={e => {
          const next = e.nativeEvent.contentOffset.x >= width / 2;
          if (next !== folder) onFolder(next);
        }}>
        <View style={{ width }} accessibilityElementsHidden={folder} importantForAccessibility={folder ? 'no-hide-descendants' : 'auto'}>
          <DeviceAccess disabled={busy} onScan={onScan} />
        </View>
        <View style={{ width }} accessibilityElementsHidden={!folder} importantForAccessibility={folder ? 'auto' : 'no-hide-descendants'}>
          {children}
        </View>
      </ScrollView>}
    </View> : <>
      <Text accessibilityRole="header" className="font-ui text-tx font-semibold mb-2">{t('Scan folder')}</Text>
      {children}
    </>}
  </View>;
}
