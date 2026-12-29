// Obsidian (dark) & Ivory (light) native themes, the same palettes as the desktop
// widget. Every color used by the TSX UI comes from this module; palette()/ink()/
// goldAlpha() read the persisted theme signal so styles switch immediately.
// Fonts are Android's own families: system sans for text, the same face with
// tabular figures for numbers.
import type { ViewStyle, TextStyle, ImageStyle } from 'nsh';
import { config } from '../app/state';
import { direction, type ChangeDirection } from '../core/format';

export const FONT_UI = 'sans-serif';
export const FONT_NUM = 'sans-serif';

const DARK = {
  isLight: false,
  text: '#f2f4f8',
  ivory: '#f6f2ea',
  name: '#edf1f7',
  value: '#f7f3eb',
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
  statusOpen: '#f5d595',
  statusClosed: '#8f9caf',
  liveDot: '#ffe2ac',
  liveDotClosed: '#6d7a8d',
  liveGlow: 'rgba(244,204,130,0.13)',
  liveGlowShadow: 'rgba(255,213,143,0.65)',
  gold: '#f4cc82',
  goldSoft: '#ffe2ac',
  goldDeep: '#e4aa5e',
  goldInk: '#23190a',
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
  cardBgColor: '#0c131d',
  cardBg:
    'radial-gradient(circle at top right, rgba(244,187,104,0.22), rgba(244,187,104,0.055) 38%, rgba(244,187,104,0) 65%), ' +
    'radial-gradient(circle at bottom left, rgba(62,124,245,0.17), rgba(62,124,245,0) 62%), ' +
    'linear-gradient(155deg, #182333 0%, #111927 44%, #0c131d 100%)',
  cardBorder: 'rgba(255,255,255,0.095)',
  cardShadow: '0 14px 24px -8px rgba(0,0,0,0.58), 0 3px 8px rgba(0,0,0,0.36), inset 0 1px 0 rgba(255,255,255,0.085)',
  dialogBgColor: '#0c131d',
  dialogBg:
    'radial-gradient(circle at top right, rgba(244,187,104,0.17), rgba(244,187,104,0.035) 38%, rgba(244,187,104,0) 66%), ' +
    'radial-gradient(circle at bottom left, rgba(62,124,245,0.13), rgba(62,124,245,0) 64%), ' +
    'linear-gradient(155deg, #172232 0%, #101825 46%, #0c131d 100%)',
  dialogBorder: 'rgba(255,255,255,0.1)',
  dialogShadow: 'inset 0 1px 0 rgba(255,255,255,0.085), 0 8px 20px rgba(0,0,0,0.35)',
  toastBg: 'rgba(19,27,39,0.975)',
  toastShadow: '0 8px 24px rgba(0,0,0,0.46)',
  toastInfoText: '#f7e9d0',
  toastSuccessText: '#a9f0d5',
  toastErrorText: '#ffd6da',
  inputText: '#f3f5f8',
  inputBg: 'rgba(255,255,255,0.052)',
  inputBorder: 'rgba(255,255,255,0.085)',
  inputFocusBg: 'rgba(255,255,255,0.064)',
  inputFocusBorder: 'rgba(244,204,130,0.55)',
  inputFocusRing: 'rgba(244,204,130,0.105)',
  tabInactive: '#9aa7ba',
  tabCountInactiveBg: 'rgba(255,255,255,0.075)',
  tabCountInactive: '#bac5d5',
  tabActiveGradient: 'linear-gradient(135deg, #ffe5b1 0%, #f2bd70 100%)',
  tabActiveShadow: '0 4px 12px rgba(236,174,88,0.24), inset 0 1px 0 rgba(255,255,255,0.52)',
  skeletonStrong: 'rgba(255,255,255,0.07)',
  skeletonSoft: 'rgba(255,255,255,0.045)',
  emptyOrbitBg: 'rgba(244,204,130,0.045)',
  emptyOrbitGlow: 'radial-gradient(circle at 30% 20%, rgba(255,226,172,0.18), rgba(244,204,130,0.045))',
  emptyOrbitBorder: 'rgba(244,204,130,0.15)',
  emptyOrbitShadow: '0 8px 22px rgba(0,0,0,0.22)',
  primaryBg: '#f3c57f',
  primaryGradient: 'linear-gradient(135deg, #ffe5b1 0%, #f0b96b 100%)',
  primaryShadow: '0 5px 14px rgba(236,174,88,0.22), inset 0 1px 0 rgba(255,255,255,0.5)',
  primaryText: '#23190a',
  toggleOnGradient: 'linear-gradient(135deg, #fbdc9d 0%, #eab563 100%)',
  toggleOffBg: 'rgba(255,255,255,0.115)',
  toggleThumbOn: '#23190a',
  toggleThumbOff: '#b4bfce',
  badgeEstText: '#f0d090',
  badgeEstBg: 'rgba(244,204,130,0.105)',
  badgeNavText: '#8ecbff',
  badgeNavBg: 'rgba(108,183,255,0.11)',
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
  ivory: '#17212c',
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
  statusOpen: '#8a5510',
  statusClosed: '#667386',
  liveDot: '#cf8620',
  liveDotClosed: '#a2acb8',
  liveGlow: 'rgba(208,138,40,0.2)',
  liveGlowShadow: 'rgba(208,138,40,0.42)',
  gold: '#946014',
  goldSoft: '#87540e',
  goldDeep: '#c48a3a',
  goldInk: '#23190a',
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
  cardBgColor: '#fbf8f1',
  cardBg:
    'radial-gradient(circle at top right, rgba(247,183,86,0.26), rgba(247,183,86,0.07) 38%, rgba(247,183,86,0) 65%), ' +
    'radial-gradient(circle at bottom left, rgba(100,150,235,0.13), rgba(100,150,235,0) 62%), ' +
    'linear-gradient(155deg, #fffdf8 0%, #f8f3e9 46%, #eef3fa 100%)',
  cardBorder: 'rgba(96,76,44,0.14)',
  cardShadow: '0 16px 28px -10px rgba(47,55,70,0.28), 0 3px 8px rgba(47,55,70,0.12), inset 0 1px 0 rgba(255,255,255,0.95)',
  dialogBgColor: '#fdfaf3',
  dialogBg:
    'radial-gradient(circle at top right, rgba(247,183,86,0.2), rgba(247,183,86,0.045) 38%, rgba(247,183,86,0) 66%), ' +
    'radial-gradient(circle at bottom left, rgba(100,150,235,0.1), rgba(100,150,235,0) 64%), ' +
    'linear-gradient(155deg, #fffefb 0%, #f8f4ec 52%, #f1f3f7 100%)',
  dialogBorder: 'rgba(96,76,44,0.14)',
  dialogShadow: 'inset 0 1px 0 rgba(255,255,255,0.95), 0 8px 24px rgba(47,55,70,0.16)',
  toastBg: 'rgba(255,252,246,0.985)',
  toastShadow: '0 10px 26px rgba(47,55,70,0.22)',
  toastInfoText: '#3a2b12',
  toastSuccessText: '#0a6b50',
  toastErrorText: '#9b1f38',
  inputText: '#1b2633',
  inputBg: 'rgba(255,255,255,0.72)',
  inputBorder: 'rgba(42,62,88,0.13)',
  inputFocusBg: 'rgba(255,255,255,0.95)',
  inputFocusBorder: 'rgba(166,104,28,0.65)',
  inputFocusRing: 'rgba(214,150,55,0.16)',
  tabInactive: '#5c6b7e',
  tabCountInactiveBg: 'rgba(42,62,88,0.08)',
  tabCountInactive: '#47576b',
  tabActiveGradient: 'linear-gradient(135deg, #ffe2a6 0%, #eeb15c 100%)',
  tabActiveShadow: '0 4px 12px rgba(214,150,55,0.28), inset 0 1px 0 rgba(255,255,255,0.6)',
  skeletonStrong: 'rgba(38,58,86,0.11)',
  skeletonSoft: 'rgba(38,58,86,0.07)',
  emptyOrbitBg: 'rgba(190,124,34,0.07)',
  emptyOrbitGlow: 'radial-gradient(circle at 30% 20%, rgba(230,165,70,0.22), rgba(190,124,34,0.06))',
  emptyOrbitBorder: 'rgba(180,118,32,0.22)',
  emptyOrbitShadow: '0 8px 22px rgba(47,55,70,0.1)',
  primaryBg: '#eeb15c',
  primaryGradient: 'linear-gradient(135deg, #ffda98 0%, #ecaf57 100%)',
  primaryShadow: '0 5px 14px rgba(203,140,50,0.28), inset 0 1px 0 rgba(255,255,255,0.55)',
  primaryText: '#23190a',
  toggleOnGradient: 'linear-gradient(135deg, #f8d38c 0%, #e6a94e 100%)',
  toggleOffBg: 'rgba(42,62,88,0.16)',
  toggleThumbOn: '#23190a',
  toggleThumbOff: '#ffffff',
  badgeEstText: '#87540e',
  badgeEstBg: 'rgba(180,118,32,0.11)',
  badgeNavText: '#1c5e9e',
  badgeNavBg: 'rgba(46,125,210,0.1)',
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

/** Warm champagne tint for selected/pinned states. */
export const goldAlpha = (alpha: number): string => (palette().isLight ? `rgba(164,100,20,${alpha})` : `rgba(244,204,130,${alpha})`);

/** Bright warm glow accents. */
export const warmAlpha = (alpha: number): string => (palette().isLight ? `rgba(214,142,42,${alpha})` : `rgba(255,226,172,${alpha})`);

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

export interface ChangePalette {
  dir: ChangeDirection;
  color: string;
  bg: string;
  label: string;
  down: boolean;
  big: boolean;
}

export function changePalette(change: number | null | undefined, redUp: boolean, threshold = 2): ChangePalette {
  const p = palette();
  const dir = direction(change);
  const big = dir !== 'flat' && change !== null && change !== undefined && Math.abs(Number(change)) >= Number(threshold ?? 2);
  if (dir === 'flat') return { dir, color: p.flat, bg: ink(0.055), label: formatChange(change), down: false, big: false };
  const positive = dir === 'positive';
  const useRed = positive === redUp;
  const color = useRed ? p.up : p.down;
  return {
    dir,
    color,
    bg: useRed ? dangerTint(0.11) : successTint(0.105),
    label: formatChange(change),
    down: dir === 'negative',
    big,
  };
}

function formatChange(change: number | null | undefined): string {
  if (change === null || change === undefined || !Number.isFinite(Number(change))) return '--';
  let value = Number(change);
  if (Math.abs(value) < 0.005) value = 0;
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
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
