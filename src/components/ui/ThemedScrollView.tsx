import { useEffect, useRef, useState, type ComponentProps, type ComponentRef, type Ref } from 'react';
import { Animated, Platform, ScrollView, View, type ScrollViewProps } from 'react-native';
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
  const [opacity] = useState(() => new Animated.Value(0));
  const [top] = useState(() => new Animated.Value(0));
  const [length] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { clearTimeout(timer.current); opacity.stopAnimation(); }, [opacity]);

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
        if (range <= 0 || track <= 0) { opacity.setValue(0); return; }
        const size = Math.min(track, Math.max(24, track * layoutMeasurement.height / contentSize.height));
        length.setValue(size);
        top.setValue(2 + (track - size) * Math.max(0, Math.min(1, contentOffset.y / range)));
        opacity.setValue(1);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: false }).start();
        }, 420);
      }} />
    {showsVerticalScrollIndicator && <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', right: 2, top, height: length, width: 5, borderRadius: 3, borderWidth: 1,
        borderColor: lightThumb ? '#343434' : '#dddddd', backgroundColor: lightThumb ? '#e8e8e8' : '#525252', opacity }} />}
  </View>;
}

export function renderThemedScroll(props: ScrollViewProps) {
  return <ThemedScrollView {...props} />;
}
