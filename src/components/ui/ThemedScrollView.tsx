import { type ComponentProps, type ComponentRef, type Ref } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Platform, ScrollView, View, type ScrollViewProps } from 'react-native';
import { ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { useAppTheme } from '@/theme/ThemeProvider';
import { contrastText } from '@/lib/color';

type Props = ScrollViewProps & {
  ref?: Ref<ComponentRef<typeof ScrollView>>;
  pageColor?: string;
  gestureScroll?: boolean;
  requireToFail?: ComponentProps<typeof GestureScrollView>['requireToFail'];
};

export function ThemedScrollView({ pageColor, gestureScroll, requireToFail, ...props }: Props) {
  const { isDark } = useAppTheme();
  const lightThumb = pageColor ? contrastText(pageColor) === '#ffffff' : isDark;
  const Scroller = gestureScroll ? GestureScrollView : ScrollView;
  const gestureProps = gestureScroll ? { requireToFail } : {};
  const opacity = useSharedValue(0);
  const thumb = useSharedValue({ top: 0, height: 0 });
  const thumbStyle = useAnimatedStyle(() => ({ ...thumb.get(), opacity: opacity.get() }));

  if (Platform.OS !== 'android' || props.horizontal) {
    return <Scroller {...props} {...gestureProps} indicatorStyle={lightThumb ? 'white' : 'black'} />;
  }
  const { style, onScroll, scrollEventThrottle, showsVerticalScrollIndicator = true, ...rest } = props;
  return <View style={[{ flexGrow: 1, flexShrink: 1 }, style]}>
    <Scroller {...rest} {...gestureProps} showsVerticalScrollIndicator={false} scrollEventThrottle={scrollEventThrottle ?? 32}
      onScroll={event => {
        onScroll?.(event);
        if (!showsVerticalScrollIndicator) return;
        const { layoutMeasurement, contentSize, contentOffset } = event.nativeEvent;
        const track = layoutMeasurement.height - 4;
        const range = contentSize.height - layoutMeasurement.height;
        if (range <= 0 || track <= 0) { opacity.set(0); return; }
        const size = Math.min(track, Math.max(24, track * layoutMeasurement.height / contentSize.height));
        thumb.set({ height: size, top: 2 + (track - size) * Math.max(0, Math.min(1, contentOffset.y / range)) });
        opacity.set(1);
        opacity.set(withDelay(420, withTiming(0, { duration: 180 })));
      }} />
    {showsVerticalScrollIndicator && <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
      style={[thumbStyle, { position: 'absolute', right: 2, width: 5, borderRadius: 3, borderWidth: 1,
        borderColor: lightThumb ? '#343434' : '#dddddd', backgroundColor: lightThumb ? '#e8e8e8' : '#525252' }]} />}
  </View>;
}

export function renderThemedScroll(props: ScrollViewProps) {
  return <ThemedScrollView {...props} />;
}
