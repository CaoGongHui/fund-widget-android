// Named imports keep the icon bundle limited to the actions used by the app.
import {
  ArrowLeftIcon, CheckIcon, CircleAlertIcon, DownloadIcon,
  ExternalLinkIcon, EyeIcon, EyeOffIcon, PlusIcon, RotateCwIcon,
  SearchIcon, TrashIcon, WalletIcon, XIcon,
} from 'kubai-icons-nsh/line';

export const ICONS = {
  arrowLeft: ArrowLeftIcon,
  eye: EyeIcon,
  eyeOff: EyeOffIcon,
  search: SearchIcon,
  x: XIcon,
  trash: TrashIcon,
  external: ExternalLinkIcon,
  alert: CircleAlertIcon,
  plus: PlusIcon,
  refresh: RotateCwIcon,
  check: CheckIcon,
  wallet: WalletIcon,
  download: DownloadIcon,
};
export type IconName = keyof typeof ICONS;
