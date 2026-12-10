import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import {
  composePuff,
  PUFF_PALETTE,
  resolveMascotView,
  type MascotState,
  type PuffMotion,
} from '@soliton/mascot';
import { useTheme } from '../theme/ThemeProvider';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { usePuffSettings } from './PuffSettings';
import { PuffArt } from './PuffArt';

export const PUFF_SIZES = { small: 48, medium: 96, large: 160 } as const;
export type PuffSize = keyof typeof PUFF_SIZES | number;

export interface PuffMascotProps {
  state: MascotState;
  size?: PuffSize;
  /** Speech-bubble text. Omit for Puff alone. */
  message?: string;
  /** Shows a close button on the bubble. Leave unset for essential messages. */
  onDismissMessage?: () => void;
  /** Bubble beside (row) or under (column) Puff. */
  layout?: 'row' | 'column';
  /** Overrides the default accessible label for this state. */
  accessibilityLabel?: string;
  /** Force reduced motion. Defaults to the OS reduce-motion setting. */
  reducedMotion?: boolean;
  /** Quiet mode renders Puff statically (no attention-seeking motion). */
  quietMode?: boolean;
  /** Hide the state's prop (clock, sparkles...), e.g. for avatar-sized uses. */
  hideProp?: boolean;
}

const BLINK_EVERY_MS = 4200;
const BLINK_FOR_MS = 140;

interface MotionPlan {
  kind: 'scale' | 'translateY' | 'rotate';
  to: number;
  duration: number;
}

const MOTION: Record<PuffMotion, MotionPlan> = {
  breathe: { kind: 'scale', to: 1.03, duration: 1800 },
  sleep: { kind: 'scale', to: 1.025, duration: 2600 },
  bounce: { kind: 'translateY', to: -5, duration: 700 },
  celebrate: { kind: 'translateY', to: -9, duration: 420 },
  wave: { kind: 'rotate', to: 4, duration: 520 },
  point: { kind: 'rotate', to: 3, duration: 600 },
  look: { kind: 'rotate', to: 3, duration: 1400 },
  think: { kind: 'rotate', to: -3, duration: 1600 },
  sway: { kind: 'rotate', to: 2, duration: 1800 },
};

/**
 * Puff, the Soliton mascot. Draws the shared vector artwork from @soliton/mascot and
 * animates it with lightweight native-driver transforms (never blocks touches: the
 * figure has pointerEvents="none"). Reduced motion or quiet mode shows the still frame.
 */
export function PuffMascot({
  state,
  size = 'medium',
  message,
  onDismissMessage,
  layout = 'column',
  accessibilityLabel,
  reducedMotion,
  quietMode = false,
  hideProp,
}: PuffMascotProps) {
  const theme = useTheme();
  const settings = usePuffSettings();
  const systemReducedMotion = useReducedMotion();
  const px = typeof size === 'number' ? size : PUFF_SIZES[size];
  const view = resolveMascotView(state, {
    reducedMotion: reducedMotion ?? systemReducedMotion,
    quietMode: quietMode || settings.quiet,
    label: accessibilityLabel,
    hideProp: hideProp ?? px < 56,
  });

  // Blink: swap to the closed-eye frame briefly. Cheap: one timer, one re-render.
  const [blinking, setBlinking] = useState(false);
  useEffect(() => {
    if (!view.blinks) return undefined;
    let off: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      setBlinking(true);
      off = setTimeout(() => setBlinking(false), BLINK_FOR_MS);
    }, BLINK_EVERY_MS);
    return () => {
      clearInterval(id);
      if (off) clearTimeout(off);
      setBlinking(false);
    };
  }, [view.blinks]);

  const scene = useMemo(
    () =>
      composePuff({
        pose: view.pose,
        expression: blinking ? 'blink' : view.expression,
        prop: view.prop,
      }),
    [view.pose, view.expression, view.prop, blinking],
  );

  // Body motion.
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    t.setValue(0);
    if (!view.animated) return undefined;
    const plan = MOTION[view.motion];
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: plan.duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(t, {
          toValue: plan.kind === 'rotate' ? -1 : 0,
          duration: plan.duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        ...(plan.kind === 'rotate'
          ? [
              Animated.timing(t, {
                toValue: 0,
                duration: plan.duration / 2,
                easing: Easing.inOut(Easing.quad),
                useNativeDriver: true,
              }),
            ]
          : []),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, view.animated, view.motion]);

  const plan = MOTION[view.motion];
  const transform =
    plan.kind === 'scale'
      ? [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, plan.to] }) }]
      : plan.kind === 'translateY'
        ? [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, plan.to] }) }]
        : [
            {
              rotate: t.interpolate({
                inputRange: [-1, 1],
                outputRange: [`${-plan.to}deg`, `${plan.to}deg`],
              }),
            },
          ];

  // ENABLE_MASCOT off, or the user chose to hide Puff (after all hooks have run).
  if (!settings.enabled) return null;

  const figure = (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={view.label}
      pointerEvents="none"
      style={{ width: px, height: px, transform }}
    >
      <PuffArt scene={scene} size={px} />
    </Animated.View>
  );

  if (!message) return figure;

  return (
    <View
      style={{
        flexDirection: layout,
        alignItems: 'center',
        gap: theme.spacing.s3,
      }}
    >
      {figure}
      <PuffMessage text={message} onDismiss={onDismissMessage} />
    </View>
  );
}

export interface PuffMessageProps {
  text: string;
  onDismiss?: () => void;
}

/** Puff's speech bubble. Announced politely; dismissible when `onDismiss` is given. */
export function PuffMessage({ text, onDismiss }: PuffMessageProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexShrink: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.s2,
        backgroundColor: PUFF_PALETTE.light,
        borderRadius: theme.radius.card,
        paddingVertical: theme.spacing.s3,
        paddingLeft: theme.spacing.s4,
        paddingRight: onDismiss ? theme.spacing.s1 : theme.spacing.s4,
      }}
    >
      <Text
        style={{
          flexShrink: 1,
          color: PUFF_PALETTE.navy,
          fontSize: theme.type.body.size,
          lineHeight: theme.type.body.line,
          fontWeight: '500',
        }}
      >
        {text}
      </Text>
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss Puff's message"
          hitSlop={4}
          style={{
            minWidth: theme.minTouchTarget,
            minHeight: theme.minTouchTarget,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: PUFF_PALETTE.navy, fontSize: 18, fontWeight: '600' }}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** @deprecated Use {@link PuffMascot}. Kept so existing callers keep working. */
export interface MascotProps {
  state: MascotState;
  size?: number;
  accessibilityLabel?: string;
  reducedMotion?: boolean;
  quietMode?: boolean;
}

/** Back-compatible alias: Puff without a message. */
export function Mascot({ size = 48, ...rest }: MascotProps) {
  return <PuffMascot size={size} {...rest} />;
}
