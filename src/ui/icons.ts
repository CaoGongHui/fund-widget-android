// Imported SVGs are ImageAssets; tintColor recolors these monochrome templates.
// Only the icons the mobile UI actually draws are bundled, so unused SVGs stay
// out of the APK.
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
