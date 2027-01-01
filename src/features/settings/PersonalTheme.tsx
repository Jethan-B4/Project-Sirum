import { Image } from 'expo-image';
import { useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { PrimaryButton, Section, ToggleRow } from '@/components/ui/controls';
import { BottomSheet } from '@/components/ui/sheet';
import { useConfirmation } from '@/components/ui/useConfirmation';
import { Icon } from '@/components/ui/icon';
import { RippleButton } from '@/components/ui/RippleButton';
import { useAppTheme } from '@/theme/ThemeProvider';
import { Motif } from '@/theme/Backdrop';
import { looks, themeKey, tones, type Look, type Preferences } from '@/theme/personal';
import { usePhotoCrop } from '@/theme/usePhotoCrop';
import { SettingKeys } from '@/lib/settingsKeys';
import { discardPhoto, photoUri, replacePhoto } from '@/theme/photos';
import { ColorChannels } from '../reader/ColorChannels';
import { useSettings } from './SettingsProvider';

export function PersonalTheme({ title }: { title: string }) {
  const { personal, accent, colors, isDark } = useAppTheme();
  const { setJson, get, set } = useSettings();
  const { frame, editor } = usePhotoCrop();
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState(personal.custom);
  const [valid, setValid] = useState(true);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const confirm = useConfirmation('image-outline');
  const save = (changes: Partial<Preferences>) => setJson(themeKey, { ...personal, ...changes });
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await task(); }
    catch { setError('Could not save your theme. For pictures, choose a readable image up to 32 MB.'); }
    finally { lock.current = false; setBusy(false); }
  }
  const photo = personal.photo;
  // Dragging in the picker only changes the draft, not the preset swatches.
  const presets = useMemo(() => (Object.keys(looks) as Look[]).map(key => ({
    key, look: looks[key], tone: tones(key === 'custom' ? personal.custom : looks[key].seed, isDark, false),
  })), [isDark, personal.custom]);
  const preview = tones(draft, isDark, false);
  return <Section title={title} description="Choose a look for menus and your profile. Classic restores your usual accent.">
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 6 }}>
      {presets.map(({ key, look, tone }) => {
        const on = personal.look === key;
        return <RippleButton key={key} accessibilityRole="radio" accessibilityLabel={look.title}
          accessibilityState={{ checked: on }} disabled={busy} onPress={() => run(() => save({ look: key }))}
          style={{ width: 108, padding: 7, borderWidth: 2, borderRadius: 14, borderColor: on ? accent.hex : colors.ln,
            backgroundColor: tone.bg, alignItems: 'center', gap: 4 }}>
          <View style={{ height: 48, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
            {key === 'classic' ? <Icon name="book-outline" tone={tone.ac} /> : <Motif look={key} color={tone.ac} />}
          </View>
          <Text className="font-ui text-center text-sm" style={{ color: tone.tx }}>{look.title}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 18, gap: 4 }}>
            {[tone.ac, look.detail, tone.acb].map((color, i) => <View key={i} style={{ backgroundColor: color, width: 12, height: 12, borderRadius: 6 }} />)}
            {on && <Icon name="checkmark" size={17} tone={tone.tx} />}
          </View>
        </RippleButton>;
      })}
    </ScrollView>
    {editor}
    <ToggleRow label="Animate themes" value={get(SettingKeys.deviceThemeMotion)}
      onChange={value => set(SettingKeys.deviceThemeMotion, value)} />
    <View className="flex-row items-center gap-2">
      <View style={{ width: 22, height: 22, backgroundColor: personal.custom, borderRadius: 11, borderColor: colors.ln, borderWidth: 1 }} />
      <PrimaryButton ghost disabled={busy} label="Pick a custom color" onPress={() => {
        setDraft(personal.custom); setValid(true); setDragging(false); setEditing(true);
      }} />
    </View>
    {Platform.OS !== 'web' && <>
      <Text className="font-ui text-tx font-semibold mt-3">Background picture</Text>
      <Text className="font-ui text-mu text-sm my-1">Colors and image strength adjust for readability. Pictures stay on this device.</Text>
      {photo && <Image source={{ uri: photoUri(photo) }} contentFit="cover" style={{ height: 106, borderRadius: 12, marginVertical: 6 }} />}
      <View className="flex-row flex-wrap items-center gap-x-2">
        <PrimaryButton disabled={busy} label={importing ? 'Saving…' : photo ? 'Replace image' : 'Use image from device'}
          onPress={() => run(async () => {
            setImporting(true);
            try { await replacePhoto('wallpaper', photo, frame, value => save({ photo: value, main: photo ? personal.main : true })); }
            finally { setImporting(false); }
          })} />
        {photo && <PrimaryButton ghost disabled={busy} label="Remove image" onPress={() => confirm('Remove picture?',
          'Remove the saved background from both areas. The original image stays on your device.', 'Remove',
          () => run(async () => { await save({ photo: undefined, reader: false, main: false }); discardPhoto(photo); }), true)} />}
      </View>
      {photo && <>
        <ToggleRow label="Main menu" disabled={busy} value={personal.main} onChange={main => run(() => save({ main }))} />
        <ToggleRow label="Reader" disabled={busy} value={personal.reader} onChange={reader => run(() => save({ reader }))} />
        <Text className="font-ui text-mu text-sm">{personal.reader ? 'Turn Reader off to see each book’s saved colors again.' :
          personal.main ? 'Your books keep their own colors.' : 'Saved for later. Both backgrounds are off.'}</Text>
      </>}
    </>}
    {!!error && <Text accessibilityLiveRegion="polite" className="font-ui text-tx">{error}</Text>}
    <BottomSheet visible={editing} title="Custom theme" avoidKeyboard scrollEnabled={!dragging}
      onClose={() => setEditing(false)} footer={<View className="px-4 flex-row justify-between border-t border-line py-1">
        <PrimaryButton ghost label="Cancel" onPress={() => setEditing(false)} />
        <PrimaryButton label="Use color" disabled={!valid || busy} onPress={() => {
          setEditing(false); void run(() => save({ custom: draft, look: 'custom' }));
        }} />
      </View>}>
      <View style={{ backgroundColor: preview.bg, padding: 12, marginTop: 8, borderRadius: 12, flexDirection: 'row', gap: 8 }}>
        <Icon name="library-outline" tone={preview.ac} />
        <Text className="font-ui" style={{ color: preview.tx }}>My Books</Text>
      </View>
      {editing && <ColorChannels opaque color={draft} onColor={setDraft} onDrag={setDragging} onValid={setValid} />}
    </BottomSheet>
  </Section>;
}
