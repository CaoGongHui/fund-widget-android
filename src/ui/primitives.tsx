// Small reusable native controls shared by the full card, mini bar and overlays.
// Components run once: every value that can change is derived in a computed() or
// read inside a JSX binding, so reactive props and signals stay live.
import { Image, Text, View, computed } from 'nsh';
import type { StyleProp, ViewStyle, ImageStyle } from 'nsh';
import { Button } from 'nsh/base';
import { DeltaBadge } from 'fin-ui';
import { direction, isBigMove, isNum } from '../core/format';
import { FONT_UI, ICON_STYLE, directionColor, ink, priceConvention, palette } from './theme';
import { ICONS, type IconName } from './icons';

export function Icon(props: { name: IconName; size?: number; color?: string; style?: StyleProp<ImageStyle> }) {
  return <Image src={ICONS[props.name]} style={[ICON_STYLE(props.size ?? 17, props.color ?? palette().iconMuted), props.style]} />;
}

export interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  iconSize?: number;
  size?: number;
  background?: string;
  hoverBackground?: string;
  active?: boolean;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  iconStyle?: StyleProp<ImageStyle>;
}

function iconButtonState(props: IconButtonProps) {
  const p = palette();
  const size = props.size ?? 44;
  const base: ViewStyle = {
    width: size,
    height: size,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: props.background ?? 'transparent',
    cursor: props.disabled ? 'default' : 'pointer',
  };
  return {
    style: [base, props.style] as StyleProp<ViewStyle>,
    hoverStyle: props.disabled ? undefined : ({ backgroundColor: props.hoverBackground ?? ink(0.075) } as ViewStyle),
    iconSize: props.iconSize ?? 20,
    color: props.color ?? p.icon,
    label: props.label,
    icon: props.icon,
    iconStyle: props.iconStyle,
    disabled: props.disabled,
    active: props.active,
    testID: props.testID,
    focusColor: p.goldSoft,
  };
}

export function IconButton(props: IconButtonProps) {
  const s = computed(() => iconButtonState(props));
  return (
    <Button
      testID={s().testID}
      accessibilityLabel={s().label}
      disabled={s().disabled}
      onPress={() => props.onPress()}
      hoverStyle={s().hoverStyle}
      activeStyle={s().disabled ? undefined : { opacity: 0.7 }}
      focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: 2, outlineStyle: 'solid' }}
      accessibilityState={s().active !== undefined ? { pressed: Boolean(s().active) } : undefined}
      style={s().style}
    >
      <Image src={ICONS[s().icon]} style={[ICON_STYLE(s().iconSize, s().color), s().iconStyle]} />
    </Button>
  );
}

export type BadgeTone = 'est' | 'nav' | 'neutral' | 'success';

function badgePalette(tone: BadgeTone) {
  const p = palette();
  if (tone === 'est') return { color: p.badgeEstText, background: p.badgeEstBg };
  if (tone === 'nav') return { color: p.badgeNavText, background: p.badgeNavBg };
  if (tone === 'success') return { color: p.badgeSuccessText, background: p.badgeSuccessBg };
  return { color: p.badgeNeutralText, background: p.badgeNeutralBg };
}

export function Badge(props: { text: string; tone?: BadgeTone; style?: StyleProp<ViewStyle> }) {
  const s = computed(() => {
    const bp = badgePalette(props.tone ?? 'neutral');
    return {
      view: { height: 21, paddingHorizontal: 7, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: bp.background } as ViewStyle,
      viewStyle: [props.style] as StyleProp<ViewStyle>,
      text: props.text,
      color: bp.color,
    };
  });
  return (
    <View style={[s().view, s().viewStyle]}>
      <Text allowFontScaling={false} style={{ fontFamily: FONT_UI, fontSize: 11.5, fontWeight: 500, lineHeight: 15, color: s().color }}>
        {s().text}
      </Text>
    </View>
  );
}

export function ChangePill(props: { change: number | null | undefined; threshold?: number }) {
  const value = computed(() => isNum(props.change) ? Number(props.change.toFixed(2)) : undefined);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <If when={isBigMove(props.change, props.threshold)}><Dot size={5} color={directionColor(direction(value()))} /></If>
      <If when={value() !== undefined} else={<Text style={{ color: palette().muted, fontSize: 12 }}>--</Text>}>
        <DeltaBadge value={value()} locale="zh-Hans" convention={priceConvention()} />
      </If>
    </View>
  );
}

export function Dot(props: { color: string; size?: number; glow?: boolean; pulse?: boolean }) {
  const s = computed(() => {
    const p = palette();
    const size = props.size ?? 5;
    const style: ViewStyle = { width: size, height: size, borderRadius: size, backgroundColor: props.color };
    if (props.glow) style.boxShadow = `0 0 0 3px ${p.liveGlow}, 0 0 8px ${p.liveGlowShadow}`;
    if (props.pulse) {
      style.animationName = 'pulse';
      style.animationDuration = 2400;
      style.animationIterationCount = 'infinite';
      style.animationTimingFunction = 'ease-in-out';
    }
    return style;
  });
  return <View style={s()} />;
}
