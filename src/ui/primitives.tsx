// Small reusable native controls shared by the full card, mini bar and overlays.
// Components run once: every value that can change is derived in a computed() or
// read inside a JSX binding, so reactive props and signals stay live.
import { Image, Text, View, computed, lifecycle, reduceMotion } from 'nsh';
import type { StyleProp, ViewStyle, ImageStyle } from 'nsh';
import { Badge as UiBadge, Button } from 'nsh-ui';
import { DeltaBadge } from 'fin-ui';
import { direction, isBigMove, isNum } from '../core/format';
import { ICON_STYLE, directionColor, priceConvention, palette } from './theme';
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
  active?: boolean;
  expanded?: boolean;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  iconStyle?: StyleProp<ImageStyle>;
}

export function IconButton(props: IconButtonProps) {
  const side = computed(() => props.size ?? 44);
  return (
    <Button iconOnly variant="ghost" testID={props.testID} accessibilityLabel={props.label}
      disabled={props.disabled ?? false} loading={props.loading ?? false} selected={props.active ?? false}
      expandable={props.expanded !== undefined} expanded={props.expanded ?? false}
      hitSlop={Math.max(0, (44 - side()) / 2)} onPress={() => props.onPress()}
      style={[{ width: side(), height: side(), padding: 0, borderRadius: side() / 2, backgroundColor: props.background ?? 'transparent' }, props.style]}>
      <Icon name={props.icon} size={props.iconSize ?? 20} color={props.color ?? palette().icon} style={props.iconStyle} />
    </Button>
  );
}

export type BadgeTone = 'est' | 'nav' | 'neutral' | 'success';

export function Badge(props: { text: string; tone?: BadgeTone; style?: StyleProp<ViewStyle> }) {
  return (
    <UiBadge variant={props.tone === 'est' ? 'info' : props.tone === 'success' ? 'success' : 'secondary'}
      style={[{ height: 20, paddingHorizontal: 5, paddingVertical: 0, borderRadius: 6 }, props.style]}
      labelStyle={{ fontSize: 11, lineHeight: 15 }}>{props.text}</UiBadge>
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
    if (props.pulse && !reduceMotion() && lifecycle() === 'active') {
      style.animationName = 'pulse';
      style.animationDuration = 2400;
      style.animationIterationCount = 'infinite';
      style.animationTimingFunction = 'ease-in-out';
    }
    return style;
  });
  return <View style={s()} />;
}
