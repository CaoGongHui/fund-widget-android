// Entry: the personal watchlist ("自选行情") on Android, an nsh TSX app.
// Both native component libraries share one token map and appearance.
import { mount, computed, effect, keyboardFrame, lifecycle, safeArea, setColorScheme, setTheme, View } from 'nsh';
import { BackHandler } from 'nsh/mobile';
import { bootstrap, refreshOnForeground, savePosition } from './src/app/actions';
import { startTrends } from './src/app/trends';
import { positionKey } from './src/core/profit';
import { PositionPanel } from './src/ui/PositionPanel';
import { config, configLoaded, rowMenu } from './src/app/state';
import { activeTab, closeOverlay, editing, screen } from './src/ui/ui-state';
import { MainView, closeFilters } from './src/ui/MainView';
import { RowSheet } from './src/ui/RowSheet';
import { SearchPanel } from './src/ui/SearchPanel';
import { SettingsPanel } from './src/ui/SettingsPanel';
import { Toaster } from 'nsh-ui';
import { appTheme, pageStyle } from './src/ui/theme';

function Shell() {
  setTheme(appTheme);
  startTrends();
  let initialTabDone = false;
  const insets = computed(() => {
    const a = safeArea();
    const k = keyboardFrame().height;
    return {
      top: Math.max(a.top, 0),
      left: Math.max(a.left, 0),
      right: Math.max(a.right, 0),
      bottom: Math.max(a.bottom, 0) + k,
    };
  });

  // Keep native controls (inputs, scrollbars, spinner) in the chosen appearance
  // and the system status bar legible on the page background.
  effect(() => {
    setColorScheme(config().theme === 'light' ? 'light' : 'dark');
  });

  // Android back: close the open sheet or page before leaving the app.
  BackHandler.on('press', () => {
    if (rowMenu()) {
      rowMenu.set(null);
      return true;
    }
    if (screen() !== 'main') {
      closeOverlay();
      return true;
    }
    return closeFilters();
  });

  // Coming back from the background: run a tick at once (it fetches only when
  // a followed market is open or "仅交易时段自动刷新" is off) instead of
  // waiting for the timer Android may have frozen.
  let lastLifecycle = lifecycle();
  effect(() => {
    const state = lifecycle();
    if (state === 'active' && lastLifecycle === 'background') {
      refreshOnForeground();
    }
    lastLifecycle = state;
  });

  // If there are no funds but there are stocks, start on the stocks tab.
  effect(() => {
    if (!configLoaded() || initialTabDone) return;
    initialTabDone = true;
    const c = config();
    if (c.funds.length === 0 && c.stocks.length > 0) activeTab.set('stocks');
  });

  return (
    <View style={[pageStyle(), { paddingTop: insets().top, paddingLeft: insets().left, paddingRight: insets().right, paddingBottom: insets().bottom }]}>
      {screen() === 'main' ? <MainView /> : null}
      <If when={editing()}>{(entry) => (
        <PositionPanel entry={entry()} units={config().positions[positionKey(entry())] ?? 0}
          onClose={closeOverlay} onSave={(units) => { savePosition(positionKey(entry()), units); closeOverlay(); }} />
      )}</If>
      {screen() === 'search' ? <View testID="search-panel" style={{ flex: 1, minHeight: 0 }}><SearchPanel /></View> : null}
      {screen() === 'settings' ? <View testID="settings-panel" style={{ flex: 1, minHeight: 0 }}><SettingsPanel /></View> : null}
      <RowSheet />
      <Toaster visibleToasts={1} offset={{ bottom: 60 }} />
    </View>
  );
}

mount(Shell);
void bootstrap().catch((err) => {
  console.error('启动失败', err);
});
