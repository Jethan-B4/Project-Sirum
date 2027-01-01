import { ThemeSymbol } from '@/theme/ThemeArt';
import { Backdrop } from '@/theme/Backdrop';
import { useMotion } from '@/components/ui/useMotion';
import { useTranslate } from '@/features/settings/useTranslate';
import { ThemedScrollView as ScrollView } from '@/components/ui/ThemedScrollView';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Animated as Native, AccessibilityInfo, BackHandler, useWindowDimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { toastDestination } from './toastMotion';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconButton, type IconName } from '@/components/ui/icon';
import { useScrollIndicator, useSettings } from '@/features/settings/SettingsProvider';
import { categories, type LibraryCategory } from '@/db/repositories/categories';
import { countVisible, SettingKeys } from '@/lib/settingsKeys';
import { contrastText } from '@/lib/color';
import { useAppTheme } from '@/theme/ThemeProvider';
import { RippleButton } from '@/components/ui/RippleButton';
import { SlideReveal } from '@/components/ui/SlideReveal';
import { ButtonHints } from '@/components/ui/ButtonHint';
import { useDrawerMotion } from './useDrawerMotion';
import { SirumWordmark } from '@/components/ui/sirum-art';

/** Top app bar (prototype `.bar`): optional leading control, title + count pill, actions. */
export function AppBar({
  compact = false,
  title,
  count,
  leading,
  onBack,
  backLabel = 'Back',
  actions,
  customAction,
  beforeTitle,
}: {
  compact?: boolean;
  title: React.ReactNode;
  count?: number;
  leading?: 'menu' | 'back' | 'none';
  onBack?: () => void;
  backLabel?: string;
  actions?: { icon: IconName; label: string; onPress: () => void }[];
  /** Arbitrary trailing control (e.g. the reader's "Aa" button). */
  beforeTitle?: React.ReactNode;
  customAction?: React.ReactNode;
}) {
  const router = useRouter();
  const t = useTranslate();
  const showMenu = leading === 'menu';

  return (
    <View className={compact ? 'flex-row items-center gap-1 py-0.5 px-2' : 'flex-row items-center gap-1 pt-3 pb-2 px-3'}>
      {leading === 'back' && (
        <IconButton icon="arrow-back" label={backLabel} onPress={onBack ?? (() => router.back())} />
      )}
      {showMenu && <MenuButton />}
      {beforeTitle}
      <View className="flex-1 min-w-0 flex-row items-center gap-2.5">
        {typeof title === 'string' ? (
          <Text className="font-ui text-tx text-[22px] font-semibold flex-shrink" numberOfLines={1}>
            {compact ? title : t(title)}
          </Text>
        ) : (
          title
        )}
        {count !== undefined && (
          <View className="bg-surface-2 rounded-2xl px-2.5 py-0.5">
            <Text className="font-ui text-[13px] font-medium text-tx">{count}</Text>
          </View>
        )}
      </View>
      {(actions?.length || customAction) ? <View className="flex-row items-center">
        {actions?.map(a => <IconButton key={a.label} icon={a.icon} label={a.label} onPress={a.onPress} />)}
        {customAction}
      </View> : null}
    </View>
  );
}

export function MenuButton() {
  const { openDrawer, pullDrawer } = useChrome();
  return <View {...pullDrawer} style={{ marginLeft: -10, paddingLeft: 10 }}>
    <IconButton icon="menu" label="Menu" onPress={openDrawer} />
  </View>;
}

// --- Bottom navigation (prototype `.bn`) ------------------------------------

const NAV_ITEMS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Library', icon: 'library' },
  history: { label: 'History', icon: 'time-outline' },
  import: { label: 'Import', icon: 'add' },
  '(preferences)': { label: 'Settings', icon: 'settings-outline' },
};

function NavButton({ label, icon, selected, onPress }: {
  label: string; icon: IconName; selected: boolean; onPress(): void;
}) {
  const { accent, personal } = useAppTheme();
  const t = useTranslate();
  const active = useSharedValue(selected ? 1 : 0);
  const scale = useSharedValue(1);
  React.useEffect(() => {
    active.set(withTiming(selected ? 1 : 0, { duration: 160 }));
  }, [active, selected]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: active.get(), transform: [{ scaleX: 0.78 + 0.22 * active.get() }],
  }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={t(label)} accessibilityState={{ selected }}
      onPress={onPress} onPressIn={() => {
        scale.set(withSequence(withTiming(0.93, { duration: 85 }),
          withDelay(240, withTiming(0.87, { duration: 160 }))));
      }}
      onPressOut={() => { scale.set(withSpring(1, { damping: 16, stiffness: 280 })); }}
      className="flex-1 min-h-12 items-center justify-center">
      <Animated.View style={[{ alignItems: 'center', maxWidth: '100%' }, pressStyle]} pointerEvents="none">
        <View className="px-5 py-1 mb-0.5 items-center justify-center">
          <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 18, backgroundColor: accent.acb }, pillStyle]} />
          {selected && <View style={{ position: 'absolute', right: 3, top: 2 }}>
            <ThemeSymbol look={personal.look} color={accent.hex} size={13} />
          </View>}
          <Icon name={icon} size={22} tone={selected ? contrastText(accent.acb) : 'muted'} />
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className={`font-ui text-[12px] ${selected ? '' : 'text-mu'}`}
          style={selected ? { color: accent.hex, fontWeight: '600' } : undefined}>{t(label)}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function BottomNav({ state, navigateToTab, emitter, insets }: BottomTabBarProps) {
  const router = useRouter();
  const { get } = useSettings();
  const { from } = useGlobalSearchParams<{ from?: string }>();
  const path = usePathname();
  if (path.startsWith('/settings-') || get(SettingKeys.deviceNavMode) === 'side' || from === 'reader') return null;
  return (
    <View className="bg-surface border-t border-line pt-2 flex-row"
      style={{ paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: Math.max(insets.bottom, 8) + 4 }}>
      {state.routes.map((route, index) => {
        const item = NAV_ITEMS[route.name];
        const selected = state.index === index;
        return <NavButton key={route.key} {...item} selected={selected} onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (event.defaultPrevented) return;
          if (route.name === '(preferences)') router.navigate('/settings');
          else if (!selected) navigateToTab(route.key);
        }} />;
      })}
    </View>
  );
}

// --- Chrome context (drawer + toast live at the root) ------------------------

export interface ToastAction {
  label: string;
  onPress: () => void;
}

interface ChromeContextValue {
  libraryVisit: number;
  openDrawer(): void;
  pullDrawer?: ReturnType<typeof useDrawerMotion>['pull'];
  toast(message: string, action?: ToastAction, durationMs?: number): void;
}

const ChromeContext = React.createContext<ChromeContextValue>({
  libraryVisit: 0,
  openDrawer: () => {},
  toast: () => {},
});

export function useChrome(): ChromeContextValue {
  return React.useContext(ChromeContext);
}

type ToastData = { id: number; durationMs: number; message: string; action?: ToastAction };

export function ChromeProvider({ children }: { children: React.ReactNode }) {
  const sequence = React.useRef(0);
  const [libraryVisit, visitLibrary] = React.useReducer(value => value + 1, 0);
  const drawer = useDrawerMotion();
  const [toastData, setToastData] = React.useState<ToastData | null>(null);
  const dismiss = React.useCallback((id: number) => setToastData(current => current?.id === id ? null : current), []);

  const toast = React.useCallback((message: string, action?: ToastAction, durationMs = 2800) => {
    setToastData({ id: ++sequence.current, message, action, durationMs });
    // Announce toasts (including the Undo action) so screen reader users hear
    // confirmations and failures that are otherwise purely visual.
    AccessibilityInfo.announceForAccessibility(action ? `${message}. ${action.label}` : message);
  }, []);

  return (
    <ChromeContext.Provider value={{ libraryVisit, openDrawer: drawer.open, pullDrawer: drawer.pull, toast }}>
      <View className="flex-1" accessibilityElementsHidden={drawer.visible}
        importantForAccessibility={drawer.visible ? 'no-hide-descendants' : 'auto'}>
        <ButtonHints>{children}</ButtonHints>
      </View>
      <SideDrawer visitLibrary={visitLibrary} drawer={drawer} />
      {toastData && <Toast key={toastData.id} toastData={toastData}
        dismiss={dismiss} />}
    </ChromeContext.Provider>
  );
}

function Toast({ toastData, dismiss }: { toastData: ToastData; dismiss(id: number): void }) {
  const { colors, accent } = useAppTheme();
  const { duration } = useMotion();
  const { width, height } = useWindowDimensions();
  const [held, setHeld] = React.useState(false);
  const onDismiss = React.useCallback(() => dismiss(toastData.id), [dismiss, toastData.id]);
  React.useEffect(() => {
    if (held) return;
    const timer = setTimeout(onDismiss, toastData.durationMs);
    return () => clearTimeout(timer);
  }, [held, onDismiss, toastData.durationMs]);

  const offset = useSharedValue({ x: 0, y: 0 });
  const start = useSharedValue({ x: 0, y: 0 });
  const exiting = useSharedValue(false);
  const pan = usePanGesture({
    minDistance: 6, maxPointers: 1, shouldCancelWhenOutside: false,
    onBegin: () => {
      'worklet';
      scheduleOnRN(setHeld, true);
    },
    onActivate: () => {
      'worklet';
      if (exiting.get()) return;
      cancelAnimation(offset);
      start.set(offset.get());
    },
    onUpdate: e => {
      'worklet';
      if (!exiting.get()) offset.set({ x: start.get().x + e.translationX, y: start.get().y + e.translationY });
    },
    onDeactivate: e => {
      'worklet';
      if (exiting.get()) return;
      const target = !e.canceled && toastDestination(start.get().x + e.translationX, start.get().y + e.translationY,
        e.velocityX, e.velocityY, width, height);
      const time = Math.min(240, Math.round(duration * 0.65));
      if (target) {
        exiting.set(true);
        if (!time) scheduleOnRN(onDismiss);
        else offset.set(withTiming(target, { duration: time, easing: Easing.out(Easing.quad) }, done => {
          if (done) scheduleOnRN(onDismiss);
        }));
      } else {
        const home = { x: 0, y: 0 };
        offset.set(time ? withTiming(home, { duration: time }) : home);
      }
    },
    onFinalize: () => {
      'worklet';
      if (!exiting.get()) scheduleOnRN(setHeld, false);
    },
  });
  const slide = useAnimatedStyle(() => {
    const { x, y } = offset.get();
    return { transform: [{ translateX: x }, { translateY: y }], opacity: Math.max(0.35, 1 - Math.hypot(x, y) / 480) };
  });
  return <GestureHandlerRootView pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 999 }]}>
    <GestureDetector gesture={pan}><Animated.View onAccessibilityEscape={onDismiss} style={[slide, {
      position: 'absolute', left: 16, right: 16, bottom: 84,
      backgroundColor: colors.sf,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: colors.ln,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 8,
    }]}>
      <Text style={{ color: colors.tx, fontSize: 14, flex: 1, marginRight: 12 }} numberOfLines={2}>
        {toastData.message}
      </Text>
      {toastData.action && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={toastData.action.label}
          onPress={() => {
            const act = toastData.action;
            onDismiss();
            act?.onPress();
          }}
          hitSlop={8}
          style={{
            paddingVertical: 6,
            paddingHorizontal: 12,
            borderRadius: 8,
            backgroundColor: colors.sf2,
          }}>
          <Text style={{ color: accent.hex, fontWeight: '700', fontSize: 13.5 }}>
            {toastData.action.label}
          </Text>
        </Pressable>
      )}
    </Animated.View></GestureDetector>
  </GestureHandlerRootView>;
}

// --- Side drawer (prototype `.dr`) -------------------------------------------

function SideDrawer({ drawer, visitLibrary }: { drawer: ReturnType<typeof useDrawerMotion>; visitLibrary(): void }) {
  const { visible: open, close: onClose } = drawer;
  const { get, setMany } = useSettings();
  const { toast } = useChrome();
  const current = get(SettingKeys.activeCategory);
  const [expanded, setExpanded] = React.useState(false);
  const [groups, setGroups] = React.useState<LibraryCategory[]>([]);
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    categories.list().then(rows => { if (active) setGroups(rows.filter(group => group.id !== 'all')); })
      .catch(() => { if (active) { setGroups([]); toast('Could not load categories.'); } });
    return () => { active = false; };
  }, [open, toast]);
  const showScrollbar = useScrollIndicator('main');
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { accent } = useAppTheme();

  React.useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [open, onClose]);

  const t = useTranslate();
  if (!open) return null;

  const go = (route: string) => {
    onClose();
    router.navigate(route as never);
  };

  const library = async (id: string) => {
    try {
      await setMany({ [SettingKeys.activeCategory]: id, [SettingKeys.libraryFilters]: {} });
      visitLibrary();
      go('/');
    } catch { toast('Could not open your library.'); }
  };

  const onLibrary = pathname === '/' || pathname === '/index';

  const item = (
    icon: IconName,
    label: string,
    onPress: () => void,
    activeItem?: boolean
  ) => (
    <RippleButton
      key={label}
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-5 px-5 py-3.5"
      style={activeItem ? { backgroundColor: accent.acb } : undefined}>
      <Icon name={icon} size={22} tone={activeItem ? contrastText(accent.acb) : 'default'} />
      <Text
        className="flex-1 font-ui text-base text-tx"
        style={activeItem ? { color: contrastText(accent.acb) } : undefined}>
        {t(label)}
      </Text>
    </RippleButton>
  );

  return (
    <GestureHandlerRootView style={[StyleSheet.absoluteFill, { zIndex: 20 }]} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <Native.View className="absolute inset-0 bg-black/55" style={{ opacity: drawer.position }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Close navigation')} className="flex-1" onPress={onClose} />
      </Native.View>
      <Native.View className="absolute top-0 bottom-0 left-0 bg-surface border-r border-line"
        style={{ paddingTop: insets.top, paddingLeft: insets.left, width: drawer.width, transform: [{ translateX: drawer.slide }] }}>
        <View {...drawer.push} className="flex-1">
          <ScrollView showsVerticalScrollIndicator={showScrollbar} contentContainerStyle={{ paddingBottom: insets.bottom + 8 }}>
            <View className="px-2 pt-4 pb-3"><SirumWordmark /></View>
            {item('library', 'My Books', () => library('all'), onLibrary && !groups.some(group => group.id === current))}
            <RippleButton accessibilityRole="button" accessibilityState={{ expanded }}
              onPress={() => setExpanded(value => !value)} className="flex-row items-center gap-5 px-5 py-3.5">
              <Icon name="pricetags-outline" size={22} />
              <Text className="flex-1 font-ui text-base text-tx">{t('Categories')}</Text>
              <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} />
            </RippleButton>
            <SlideReveal expanded={expanded}>
              <View className="ml-5 border-l border-line">
                {groups.map(group => {
                  const selected = onLibrary && current === group.id;
                  const activeText = selected ? { color: contrastText(accent.acb) } : undefined;
                  return <RippleButton key={group.id} accessibilityRole="button" accessibilityState={{ selected }}
                    onPress={() => library(group.id)} className="flex-row items-center gap-2 min-h-12 px-5 py-2"
                    style={selected ? { backgroundColor: accent.acb } : undefined}>
                    <Text style={activeText} className="flex-1 font-ui text-base text-tx">{group.name}</Text>
                    {countVisible(get(SettingKeys.categoryCount), selected) &&
                      <Text style={activeText} className="font-ui text-mu">{group.total}</Text>}
                  </RippleButton>;
                })}
                {item('options-outline', 'Manage categories', () => go('/settings-categories'), pathname === '/settings-categories')}
              </View>
            </SlideReveal>
            <View className="border-t border-line my-2" />
            {item('time-outline', 'History', () => go('/history'), pathname === '/history')}
            {item('add', 'Import', () => go('/import'), pathname === '/import')}
            {item('settings-outline', 'Settings', () => go('/settings'), pathname.startsWith('/settings'))}
          </ScrollView>
        </View>
        <GestureDetector gesture={drawer.resize}>
          <View collapsable={false} accessible accessibilityRole="adjustable"
            accessibilityLabel={t('Drawer width')} accessibilityHint="Hold and drag the right edge to resize"
            accessibilityValue={{ text: Math.round(drawer.width) + ' points' }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={e => void drawer.save(drawer.width + (e.nativeEvent.actionName === 'increment' ? 24 : -24))}
            style={{ position: 'absolute', right: 0, top: '35%', bottom: '35%', width: 24, justifyContent: 'center', alignItems: 'center' }}>
            <View className="rounded-full bg-line" style={[{ width: 4, height: 48 }, drawer.resizing && { backgroundColor: accent.hex }]} />
          </View>
        </GestureDetector>
      </Native.View>
    </GestureHandlerRootView>
  );
}

// --- Screen wrapper -----------------------------------------------------------

/** Tab scenes reserve bottom space through the shared navigator. */
export function Screen({ children, showNav = true }: { children: React.ReactNode; showNav?: boolean }) {
  const insets = useSafeAreaInsets();
  const { get } = useSettings();
  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top, paddingLeft: insets.left,
      paddingRight: insets.right, paddingBottom: !showNav || get(SettingKeys.deviceNavMode) === 'side' ? insets.bottom : 0 }}>
      <Backdrop />
      {children}
    </View>
  );
}
