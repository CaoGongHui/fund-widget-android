// In-app update flow on top of nsh/updater: check GitHub Releases, download the
// verified APK and hand it to Android's package installer. In a development run
// (nsh run / nsh test) checkForUpdate simply finds nothing.
import { appInfo as readAppInfo, signal } from 'nsh';
import { checkForUpdate, downloadUpdate, installAndRestart } from 'nsh/updater';
import { openUrl } from 'nsh';

export type UpdatePhase = 'idle' | 'checking' | 'uptodate' | 'available' | 'downloading' | 'installing' | 'installed' | 'error';

export interface UpdateState {
  phase: UpdatePhase;
  version?: string;
  notes?: string | null;
  url?: string;
  canInstall?: boolean;
  /** 0..1 while downloading, -1 when the size is unknown. */
  progress?: number;
  error?: string;
  /** True when the user tapped 检查更新 (show the up-to-date / failure result). */
  manual?: boolean;
}

export const updateState = signal<UpdateState>({ phase: 'idle' });
/** Version whose banner the user closed, so the banner does not come back this session. */
export const dismissedVersion = signal('');

const currentVersion = (): string => readAppInfo().version ?? '1.0.0';

export function updateErrorText(err: unknown): string {
  const e = err as { name?: string; message?: string } | null;
  if (e?.name === 'AbortError') return '下载已取消';
  return e?.message || String(err || '未知错误');
}

export async function checkUpdate(manual = false): Promise<void> {
  const cur = updateState();
  if (cur.phase === 'downloading' || cur.phase === 'installing') return;
  updateState.set({ phase: 'checking', manual });
  try {
    const found = await checkForUpdate({ locale: 'zh-CN' });
    if (!found) {
      updateState.set({ phase: 'uptodate', manual });
      return;
    }
    updateState.set({
      phase: 'available',
      version: found.version,
      notes: found.notes || '',
      url: found.url,
      canInstall: found.canInstall,
      manual,
    });
  } catch (err) {
    updateState.set({ phase: 'error', error: updateErrorText(err), manual });
  }
}

export async function installUpdate(): Promise<void> {
  const cur = updateState();
  if (cur.phase !== 'available' || !cur.version) return;
  if (cur.canInstall === false) {
    // Store links / builds that cannot self-install: open the download page.
    try {
      await openUrl(cur.url || '');
    } catch (err) {
      updateState.set({ ...cur, phase: 'error', error: updateErrorText(err), manual: true });
    }
    return;
  }
  updateState.set({ ...cur, phase: 'downloading', progress: 0, error: undefined, manual: true });
  try {
    await downloadUpdate((p) => {
      const ratio = p.total && p.total > 0 ? Math.min(1, p.received / p.total) : -1;
      const now = updateState();
      if (now.phase === 'downloading') updateState.set({ ...now, progress: ratio });
    });
    updateState.set({ ...updateState(), phase: 'installing', progress: 1, manual: true });
    await installAndRestart();
    updateState.set({ ...updateState(), phase: 'installed', manual: true });
  } catch (err) {
    updateState.set({ ...updateState(), phase: 'error', error: updateErrorText(err), manual: true });
  }
}

export function dismissUpdate(): void {
  const s = updateState();
  if (s.version) dismissedVersion.set(s.version);
}

/** Quiet check shortly after launch; failures are ignored silently. */
export function autoCheckUpdate(): void {
  setTimeout(() => {
    if (updateState().phase === 'idle') void checkUpdate(false);
  }, 1200);
}

export { currentVersion };
