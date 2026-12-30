// Shared aviation-blue and midnight theme tokens.
// Fonts are Android's own families: system sans for text, the same face with
// tabular figures for numbers.
import type { ViewStyle, TextStyle, ImageStyle, Theme } from 'nsh';
import { config } from '../app/state';
import type { ChangeDirection } from '../core/format';
import type { PriceConvention } from 'fin-ui';

export const FONT_UI = 'sans-serif';
export const FONT_NUM = 'sans-serif';

const DARK = {
  isLight: false,
  text: '#f2f4f8',
  foreground: '#f4f8ff',
  name: '#edf1f7',
  value: '#f7fbff',
  soft: '#c2cbd8',
  muted: '#8d9aad',
  meta: '#8d9aae',
  caption: '#8592a5',
  faint: '#647185',
  valueEmpty: '#758296',
  code: '#9ba8bc',
  metaDot: '#5e6c80',
  footer: '#8592a5',
  footerError: '#f3c986',
  footerSep: '#566377',
  statusOpen: '#9acfff',
  statusClosed: '#8f9caf',
  liveDot: '#80c4ff',
  liveDotClosed: '#6d7a8d',
  liveGlow: 'rgba(98,177,255,0.16)',
  liveGlowShadow: 'rgba(98,177,255,0.48)',
  accentText: '#8ac5ff',
  focusRing: '#b2d9ff',
  accentStrong: '#62acff',
  accentInk: '#081d37',
  up: '#ff6677',
  down: '#27d99f',
  flat: '#98a5b7',
  success: '#68ddb4',
  warning: '#f3c986',
  danger: '#ff8090',
  icon: '#95a2b5',
  iconStrong: '#c2cbd8',
  iconMuted: '#8c99ac',
  section: '#8794a7',
  hintTitle: '#edf1f6',
  hintDesc: '#8794a7',
  resultName: '#eef2f8',
  resultAddedName: '#b6c1d0',
  resultMeta: '#8794a7',
  resultCode: '#9ba8bc',
  resultType: '#8794a7',
  placeholder: '#748195',
  searchIcon: '#8d9aad',
  kbdText: '#a9b5c6',
  sheetFoot: '#7f8c9f',
  exampleText: '#aab6c7',
  cardBgColor: '#0d1725',
  cardBg: 'linear-gradient(160deg, #132942 0%, #0d1725 54%, #101f31 100%)',
  surface: 'rgba(29,46,67,0.86)',
  surfaceBorder: 'rgba(169,211,255,0.12)',
  summaryGradient: 'linear-gradient(135deg, #1f4067 0%, #192c46 100%)',
  cardBorder: 'rgba(255,255,255,0.095)',
  cardShadow: '0 14px 24px -8px rgba(0,0,0,0.58), 0 3px 8px rgba(0,0,0,0.36), inset 0 1px 0 rgba(255,255,255,0.085)',
  dialogBgColor: '#111f31',
  dialogBg: 'linear-gradient(155deg, #182d45 0%, #111f31 100%)',
  dialogBorder: 'rgba(255,255,255,0.1)',
  dialogShadow: 'inset 0 1px 0 rgba(255,255,255,0.085), 0 8px 20px rgba(0,0,0,0.35)',
  toastBg: 'rgba(19,27,39,0.975)',
  toastShadow: '0 8px 24px rgba(0,0,0,0.46)',
  toastInfoText: '#daecff',
  toastSuccessText: '#a9f0d5',
  toastErrorText: '#ffd6da',
  inputText: '#f3f5f8',
  inputBg: 'rgba(255,255,255,0.052)',
  inputBorder: 'rgba(255,255,255,0.085)',
  inputFocusBg: 'rgba(255,255,255,0.064)',
  inputFocusBorder: 'rgba(138,197,255,0.65)',
  inputFocusRing: 'rgba(138,197,255,0.12)',
  tabInactive: '#9aa7ba',
  tabCountInactiveBg: 'rgba(255,255,255,0.075)',
  tabCountInactive: '#bac5d5',
  tabActiveGradient: 'linear-gradient(135deg, #99ceff 0%, #73afff 100%)',
  tabActiveShadow: '0 4px 12px rgba(9,58,126,0.24)',
  skeletonStrong: 'rgba(255,255,255,0.07)',
  skeletonSoft: 'rgba(255,255,255,0.045)',
  emptyOrbitBg: 'rgba(138,197,255,0.05)',
  emptyOrbitGlow: 'radial-gradient(circle at 30% 20%, rgba(138,197,255,0.18), rgba(138,197,255,0.05))',
  emptyOrbitBorder: 'rgba(138,197,255,0.18)',
  emptyOrbitShadow: '0 8px 22px rgba(0,0,0,0.22)',
  primaryBg: '#80baff',
  primaryGradient: 'linear-gradient(135deg, #99ceff 0%, #73afff 100%)',
  primaryShadow: '0 5px 14px rgba(9,58,126,0.22)',
  primaryText: '#081d37',
  toggleOnGradient: 'linear-gradient(135deg, #99ceff 0%, #73afff 100%)',
  toggleOffBg: 'rgba(255,255,255,0.115)',
  toggleThumbOn: '#081d37',
  toggleThumbOff: '#b4bfce',
  badgeEstText: '#9acfff',
  badgeEstBg: 'rgba(99,173,255,0.14)',
  badgeNavText: '#bfcde1',
  badgeNavBg: 'rgba(192,215,246,0.09)',
  badgeNeutralText: '#a9b5c6',
  badgeNeutralBg: 'rgba(255,255,255,0.065)',
  badgeSuccessText: '#8ce3c2',
  badgeSuccessBg: 'rgba(104,221,180,0.09)',
  aboutText: '#7a879a',
  versionText: '#5f6c80',
  manageName: '#e4e9f1',
  manageCode: '#7f8ca0',
  removeHover: '#ff9aa5',
} as const;

export type Palette = { -readonly [K in keyof typeof DARK]: (typeof DARK)[K] extends boolean ? boolean : string };

const LIGHT: Palette = {
  isLight: true,
  text: '#1c2734',
  foreground: '#17212c',
  name: '#1b2735',
  value: '#162230',
  soft: '#405064',
  muted: '#5f6d80',
  meta: '#5e6c7f',
  caption: '#667386',
  faint: '#8a96a5',
  valueEmpty: '#8793a3',
  code: '#647286',
  metaDot: '#9aa6b4',
  footer: '#5f6d80',
  footerError: '#95570a',
  footerSep: '#9aa5b3',
  statusOpen: '#1863ba',
  statusClosed: '#667386',
  liveDot: '#2d7ff9',
  liveDotClosed: '#a2acb8',
  liveGlow: 'rgba(45,127,249,0.16)',
  liveGlowShadow: 'rgba(45,127,249,0.38)',
  accentText: '#1664c4',
  focusRing: '#1c6dd1',
  accentStrong: '#124f9e',
  accentInk: '#ffffff',
  up: '#cf2949',
  down: '#0a8f68',
  flat: '#6b7788',
  success: '#087f5b',
  warning: '#965b08',
  danger: '#b52440',
  icon: '#5f6e82',
  iconStrong: '#344357',
  iconMuted: '#6f7d90',
  section: '#667386',
  hintTitle: '#1c2734',
  hintDesc: '#5f6d80',
  resultName: '#1c2734',
  resultAddedName: '#5f6d80',
  resultMeta: '#647184',
  resultCode: '#5c6b7e',
  resultType: '#647184',
  placeholder: '#8a96a5',
  searchIcon: '#6e7c8e',
  kbdText: '#45566b',
  sheetFoot: '#667386',
  exampleText: '#4b5b6f',
  cardBgColor: '#f5f8fc',
  cardBg: 'linear-gradient(160deg, #edf7ff 0%, #f5f8fc 54%, #eaf4fb 100%)',
  surface: 'rgba(255,255,255,0.86)',
  surfaceBorder: 'rgba(255,255,255,0.96)',
  summaryGradient: 'linear-gradient(135deg, #e0f1ff 0%, #f5fbff 100%)',
  cardBorder: 'rgba(51,102,159,0.10)',
  cardShadow: '0 5px 14px rgba(38,65,91,0.05)',
  dialogBgColor: '#f8fbff',
  dialogBg: 'linear-gradient(155deg, #ffffff 0%, #f1f7fc 100%)',
  dialogBorder: 'rgba(51,102,159,0.1)',
  dialogShadow: 'inset 0 1px 0 rgba(255,255,255,0.95), 0 8px 24px rgba(47,55,70,0.16)',
  toastBg: 'rgba(252,254,255,0.985)',
  toastShadow: '0 10px 26px rgba(47,55,70,0.22)',
  toastInfoText: '#183d6a',
  toastSuccessText: '#0a6b50',
  toastErrorText: '#9b1f38',
  inputText: '#1b2633',
  inputBg: 'rgba(255,255,255,0.72)',
  inputBorder: 'rgba(42,62,88,0.13)',
  inputFocusBg: 'rgba(255,255,255,0.95)',
  inputFocusBorder: 'rgba(34,108,224,0.68)',
  inputFocusRing: 'rgba(45,127,249,0.14)',
  tabInactive: '#5c6b7e',
  tabCountInactiveBg: 'rgba(42,62,88,0.08)',
  tabCountInactive: '#47576b',
  tabActiveGradient: 'linear-gradient(135deg, #2471e5 0%, #1e65d1 100%)',
  tabActiveShadow: '0 4px 12px rgba(45,127,249,0.2)',
  skeletonStrong: 'rgba(38,58,86,0.11)',
  skeletonSoft: 'rgba(38,58,86,0.07)',
  emptyOrbitBg: 'rgba(45,127,249,0.07)',
  emptyOrbitGlow: 'radial-gradient(circle at 30% 20%, rgba(93,166,255,0.2), rgba(45,127,249,0.06))',
  emptyOrbitBorder: 'rgba(45,127,249,0.18)',
  emptyOrbitShadow: '0 8px 22px rgba(47,55,70,0.1)',
  primaryBg: '#226ce0',
  primaryGradient: 'linear-gradient(135deg, #2471e5 0%, #1e65d1 100%)',
  primaryShadow: '0 5px 14px rgba(45,127,249,0.18)',
  primaryText: '#ffffff',
  toggleOnGradient: 'linear-gradient(135deg, #2471e5 0%, #1e65d1 100%)',
  toggleOffBg: 'rgba(42,62,88,0.16)',
  toggleThumbOn: '#ffffff',
  toggleThumbOff: '#ffffff',
  badgeEstText: '#165aab',
  badgeEstBg: 'rgba(45,127,249,0.10)',
  badgeNavText: '#435b79',
  badgeNavBg: 'rgba(53,92,139,0.08)',
  badgeNeutralText: '#4f5f72',
  badgeNeutralBg: 'rgba(38,60,90,0.075)',
  badgeSuccessText: '#087f5b',
  badgeSuccessBg: 'rgba(10,143,104,0.1)',
  aboutText: '#667386',
  versionText: '#8994a2',
  manageName: '#243141',
  manageCode: '#6b7889',
  removeHover: '#b52440',
};

/** Current palette; reading config().theme subscribes computed()/JSX bindings. */
export const palette = (): Palette => (config().theme === 'light' ? LIGHT : DARK);

/** Neutral ink for translucent fills/borders: white on dark, deep slate on light. */
export const ink = (alpha: number): string => (palette().isLight ? `rgba(28,48,76,${alpha})` : `rgba(255,255,255,${alpha})`);

/** Accent tint for selected/pinned states. */
export const accentTint = (alpha: number): string => (palette().isLight ? `rgba(34,108,224,${alpha})` : `rgba(138,197,255,${alpha})`);


export const successTint = (alpha: number): string => (palette().isLight ? `rgba(10,143,104,${alpha})` : `rgba(104,221,180,${alpha})`);
export const dangerTint = (alpha: number): string => (palette().isLight ? `rgba(200,45,70,${alpha})` : `rgba(255,102,119,${alpha})`);
export const warningTint = (alpha: number): string => (palette().isLight ? `rgba(196,125,28,${alpha})` : `rgba(244,195,122,${alpha})`);
export const blueTint = (alpha: number): string => (palette().isLight ? `rgba(40,120,205,${alpha})` : `rgba(108,183,255,${alpha})`);

/** The full-screen canvas of the Android app: the widget's card, edge to edge. */
export const pageStyle = (): ViewStyle => {
  const p = palette();
  return {
    flex: 1,
    backgroundColor: p.cardBgColor,
    backgroundImage: p.cardBg,
  };
};

export const dialogStyle = (): ViewStyle => {
  const p = palette();
  return {
    flex: 1,
    borderRadius: 24,
    backgroundColor: p.dialogBgColor,
    backgroundImage: p.dialogBg,
    borderWidth: 1,
    borderColor: p.dialogBorder,
    overflow: 'hidden',
  };
};

// fin-ui defines price-up as green; the convention prop swaps it for red-up markets.
export const motion = { press: 120, fade: 180, panel: 260 };
function appTokens(p: Palette) {
  const layer = p.isLight ? '#ffffff' : '#192b40';
  const selected = p.isLight ? '#e6f1ff' : '#233e5e';
  return {
    background: p.cardBgColor, primary: p.primaryBg, 'primary-foreground': p.primaryText,
    card: layer, 'card-foreground': p.foreground, popover: layer, 'popover-foreground': p.foreground,
    secondary: selected, 'secondary-foreground': p.soft, accent: selected, 'accent-foreground': p.accentText,
    destructive: p.danger, success: p.success, info: p.accentText, ring: p.accentText,
    input: p.isLight ? '#cbd9ea' : '#425a76', 'tabs-line-indicator': p.accentText,
    'tabs-trigger-selected-foreground': p.accentText, 'sheet': layer, 'sheet-foreground': p.foreground,
    'price-up': p.down, 'price-down': p.up, foreground: p.foreground,
    'muted-foreground': p.muted, border: p.isLight ? '#d0e1f4' : '#384e69',
    'chart-1': p.accentText, muted: p.isLight ? '#e1edf9' : '#233952',
  };
}
export const appTheme: Theme = { cssVars: {
  theme: { 'touch-target': 44, 'button-radius': 12, 'input-radius': 12, 'card-radius': 16,
    'sheet-radius': 24, 'sheet-gap': 4, duration: motion.press, 'sheet-duration': motion.panel },
  light: appTokens(LIGHT), dark: appTokens(DARK),
} };
export const priceConvention = (): PriceConvention => config().redUp ? 'red_up' : 'green_up';
export function directionColor(dir: ChangeDirection) {
  const p = palette();
  return dir === 'flat' ? p.flat : (dir === 'positive') === config().redUp ? p.up : p.down;
}

export const labelStyle = (size: number, color: string, weight: number = 400, lineHeight?: number): TextStyle => ({
  fontFamily: FONT_UI,
  fontSize: size,
  fontWeight: weight,
  color,
  ...(lineHeight !== undefined ? { lineHeight } : {}),
});

export const numStyle = (size: number, weight = 500, color?: string): TextStyle => ({
  fontFamily: FONT_NUM,
  fontSize: size,
  fontWeight: weight,
  color: color ?? palette().value,
  fontVariant: ['tabular-nums'],
});

export const ICON_STYLE = (size: number, color: string): ImageStyle => ({
  width: size,
  height: size,
  tintColor: color,
});
