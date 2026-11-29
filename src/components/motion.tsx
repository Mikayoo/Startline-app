import { ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleProp, ViewStyle } from 'react-native';

// A Pressable whose style can carry Animated values (press scale).
export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Motion for Startline. One rule: motion shows cause and effect (a source
// being checked, a field being read, a plan being built). It never decorates,
// and it switches off when the person turns on Reduce Motion.

const native = Platform.OS !== 'web';

// Arrival from nowhere: quick start, long soft settle.
export const EASE_IN = Easing.bezier(0.25, 0.8, 0.25, 1);

export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setReduce(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

// Fades and lifts its children into place, `delay` ms after it mounts or
// after `show` turns true. With Reduce Motion on it simply appears.
export function Appear({
  children,
  delay = 0,
  show = true,
  lift = 10,
  duration = 420,
  style,
}: {
  children: ReactNode;
  delay?: number;
  show?: boolean;
  lift?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!show) {
      t.setValue(0);
      return;
    }
    if (reduce) {
      t.setValue(1);
      return;
    }
    const anim = Animated.timing(t, { toValue: 1, duration, delay, easing: EASE_IN, useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [show, reduce, delay, duration, t]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: t,
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [lift, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// A small spring when `on` flips to true: a tick landing, a tile selected.
export function Pop({ on, children, style }: { on: boolean; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const s = useRef(new Animated.Value(on ? 1 : 0.6)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      s.setValue(on ? 1 : 0.6);
      return;
    }
    if (!on || reduce) {
      s.setValue(on ? 1 : 0.6);
      return;
    }
    s.setValue(0.6);
    Animated.spring(s, { toValue: 1, friction: 5, tension: 180, useNativeDriver: native }).start();
  }, [on, reduce, s]);
  return <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>;
}

// Three dots that breathe while something is being checked.
export function Dots({ color }: { color: string }) {
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [reduce, t]);
  return (
    <Animated.View style={{ flexDirection: 'row', gap: 4 }} accessible={false}>
      {[0, 1, 2].map((i) => (
        <Animated.View
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: color,
            opacity: reduce
              ? 1
              : t.interpolate({
                  inputRange: [0, 0.15 + i * 0.15, 0.5 + i * 0.15, 1],
                  outputRange: [0.3, 1, 0.3, 0.3],
                  extrapolate: 'clamp',
                }),
          }}
        />
      ))}
    </Animated.View>
  );
}

// Press feedback for anything tappable: a slight scale toward the finger,
// back on release. Spread `pressHandlers` onto the Pressable and wrap its
// face in an Animated.View with `pressStyle`.
export function usePressScale(to = 0.97) {
  const reduce = useReduceMotion();
  const s = useRef(new Animated.Value(1)).current;
  const go = (v: number) =>
    reduce
      ? undefined
      : Animated.spring(s, { toValue: v, friction: 7, tension: 300, useNativeDriver: native }).start();
  return {
    pressHandlers: { onPressIn: () => go(to), onPressOut: () => go(1) },
    pressStyle: { transform: [{ scale: s }] },
  };
}

// Shakes sideways each time `trigger` changes to a new non-zero value:
// a passcode that didn't match.
export function Shake({ trigger, children, style }: { trigger: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger || reduce) return;
    x.setValue(0);
    Animated.sequence(
      [10, -10, 7, -7, 3, 0].map((v) => Animated.timing(x, { toValue: v, duration: 55, easing: Easing.linear, useNativeDriver: native })),
    ).start();
  }, [trigger, reduce, x]);
  return <Animated.View style={[style, { transform: [{ translateX: x }] }]}>{children}</Animated.View>;
}

// A progress segment that fills from the left when `on` becomes true.
export function Fill({ on, color, track, style }: { on: boolean; color: string; track: string; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) {
      t.setValue(on ? 1 : 0);
      return;
    }
    Animated.timing(t, { toValue: on ? 1 : 0, duration: 520, easing: EASE_IN, useNativeDriver: false }).start();
  }, [on, reduce, t]);
  return (
    <Animated.View style={[style, { backgroundColor: track, overflow: 'hidden' }]}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          backgroundColor: color,
          width: t.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </Animated.View>
  );
}

// A pill that slides between equal-width slots: the active tab, a
// segmented control. Place it absolutely inside the row, under the labels.
export function SlidingPill({ index, count, width, step, style }: { index: number; count: number; width: number; step?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    if (reduce) {
      x.setValue(index);
      return;
    }
    Animated.spring(x, { toValue: index, friction: 9, tension: 120, useNativeDriver: native }).start();
  }, [index, reduce, x]);
  if (!width) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          position: 'absolute',
          width,
          transform: [{ translateX: x.interpolate({ inputRange: [0, Math.max(1, count - 1)], outputRange: [0, (step ?? width) * Math.max(1, count - 1)] }) }],
        },
      ]}
    />
  );
}
