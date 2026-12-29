// Imported SVGs are ImageAssets; tintColor recolors these monochrome templates.
// Lucide ba5f43cc2e64b851946d0b6bb97c6e81fb0ab74a (assets/icons/LICENSE.lucide).
// The two filled quote markers are the app's original assets.
import bookmarkPlus from '../../assets/icons/bookmark-plus.svg';
// Additional Lucide assets from lucide-static 1.96.0.
import eye from '../../assets/icons/eye.svg';
import eyeOff from '../../assets/icons/eye-off.svg';
import wallet from '../../assets/icons/wallet.svg';
import funnel from '../../assets/icons/funnel.svg';
import settings from '../../assets/icons/settings.svg';
import arrowDownWideNarrow from '../../assets/icons/arrow-down-wide-narrow.svg';
import arrowLeft from '../../assets/icons/arrow-left.svg';
import search from '../../assets/icons/search.svg';
import x from '../../assets/icons/x.svg';
import trash from '../../assets/icons/trash.svg';
import external from '../../assets/icons/external.svg';
import alert from '../../assets/icons/alert.svg';
import plus from '../../assets/icons/plus.svg';
import sliders from '../../assets/icons/sliders.svg';
import refresh from '../../assets/icons/refresh.svg';
import check from '../../assets/icons/check.svg';
import triUp from '../../assets/icons/tri-up.svg';
import triDown from '../../assets/icons/tri-down.svg';

export const ICONS = {
  eye, eyeOff, wallet,
  'bookmark-plus': bookmarkPlus,
  funnel,
  settings,
  'arrow-down-wide-narrow': arrowDownWideNarrow,
  arrowLeft,
  search,
  x,
  trash,
  external,
  alert,
  plus,
  sliders,
  refresh,
  check,
  triUp,
  triDown,
};
export type IconName = keyof typeof ICONS;
