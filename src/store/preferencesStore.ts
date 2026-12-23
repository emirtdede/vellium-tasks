import { api } from '../api/client';
import { readInitialLanguage } from '../i18n/I18nContext';
import { isValidLanguageCode, type LanguageCode, resolveSystemLanguage } from '../i18n/languages';
import type {
  AppIconMode,
  AppSettings,
  ButtonTextColorMode,
  CloseBehavior,
  ColorThemePresetId,
  CompletedTaskBehavior,
  DefaultStartupView,
  GradientSpec,
  LayoutMode,
  ListDensity,
  ModeThemeProfile,
  NavLayoutMode,
  Priority,
  PriorityColors,
  SearchBarMode,
  SidebarHideableItem,
  TaskNoteLinesOption,
  TaskTitleLinesOption,
  ThemeId,
  ThemeMode,
  TimeFormatPreference,
  TrashAutoPurgeDays,
  UiFontFamily,
  WeekStartDay,
  WindowBackdropKind,
} from '../types';
import { safeRemoveLocalStorage, safeSetLocalStorage } from '../utils/storage';
import {
  clampUiFontSize,
  clampZoomPercent,
  DEFAULT_GRADIENT,
  DEFAULT_PRIORITY_COLORS,
  getColorPreset,
  isValidAppIconMode,
  isValidColorPresetId,
  normalizeHexColor,
  normalizeThemeId,
  resolveEffectiveThemeMode,
  sanitizeButtonTextColorMode,
  sanitizeGradientSpec,
  sanitizeModeThemeProfile,
  sanitizePriorityColors,
  sanitizeTaskNoteLines,
  sanitizeTaskTitleLines,
  sanitizeUiFontFamily,
  sanitizeWindowBackdrop,
} from '../utils/themes';
import {
  createSelectorStore,
  type EqualityFn,
  type SelectorStore,
  shallowEqual,
  useSelectorStore,
} from './createSelectorStore';
import { reportStoreError } from './storeErrorBus';

export interface PreferencesStoreState {
  hydrated: boolean;
  themeMode: ThemeMode;
  themeId: ThemeId;
  windowBackdrop: WindowBackdropKind;
  customThemeColor: string;
  themeGradient: GradientSpec;
  buttonTextColorMode: ButtonTextColorMode;
  customButtonTextColor: string;
  separateLightDarkThemes: boolean;
  lightThemeProfile: ModeThemeProfile;
  darkThemeProfile: ModeThemeProfile;
  uiFontFamily: UiFontFamily;
  uiFontSize: number;
  translucentSidebar: boolean;
  usePointerCursors: boolean;
  spellcheckEnabled: boolean;
  taskTitleLines: TaskTitleLinesOption;
  taskNoteLines: TaskNoteLinesOption;
  appIconMode: AppIconMode;
  appIconPresetId: ColorThemePresetId;
  customIconColor: string;
  appIconGradient: GradientSpec;
  listDensity: ListDensity;
  showMenuCounts: boolean;
  searchBarMode: SearchBarMode;
  navLayoutMode: NavLayoutMode;
  hiddenSidebarItems: SidebarHideableItem[];
  zoomPercent: number;
  highContrast: boolean;
  reducedMotion: boolean;
  strongFocusRing: boolean;
  closeBehavior: CloseBehavior;
  launchAtStartup: boolean;
  launchMinimizedToTray: boolean;
  weekStartsOn: WeekStartDay;
  timeFormat: TimeFormatPreference;
  defaultStartupView: DefaultStartupView;
  defaultLayoutMode: LayoutMode;
  defaultPriority: Priority;
  priorityColors: PriorityColors;
  completedTaskBehavior: CompletedTaskBehavior;
  confirmBeforeDelete: boolean;
  trashAutoPurgeDays: TrashAutoPurgeDays;
  language: LanguageCode;
  pendingLanguage: LanguageCode | null;
  sidebarCollapsed: boolean;
}

export interface PreferencesStore extends SelectorStore<PreferencesStoreState> {
  setThemeMode: (mode: ThemeMode) => void;
  setThemeId: (id: ThemeId) => void;
  setWindowBackdrop: (backdrop: WindowBackdropKind) => void;
  setCustomThemeColor: (rawHex: string) => void;
  setThemeGradient: (spec: GradientSpec, activate?: boolean) => void;
  setButtonTextColorMode: (mode: ButtonTextColorMode) => void;
  setCustomButtonTextColor: (rawHex: string) => void;
  setSeparateLightDarkThemes: (enabled: boolean) => void;
  applySystemModeProfileIfSeparate: () => void;
  setUiFontFamily: (font: UiFontFamily) => void;
  setUiFontSize: (size: number) => void;
  setTranslucentSidebar: (enabled: boolean) => void;
  setUsePointerCursors: (enabled: boolean) => void;
  setSpellcheckEnabled: (enabled: boolean) => void;
  setTaskTitleLines: (lines: TaskTitleLinesOption) => void;
  setTaskNoteLines: (lines: TaskNoteLinesOption) => void;
  setAppIconMode: (mode: AppIconMode) => void;
  setAppIconPresetId: (presetId: ColorThemePresetId) => void;
  setCustomIconColor: (rawHex: string) => void;
  setAppIconGradient: (spec: GradientSpec, activate?: boolean) => void;
  setListDensity: (density: ListDensity) => void;
  setShowMenuCounts: (enabled: boolean) => void;
  setSearchBarMode: (mode: SearchBarMode) => void;
  setNavLayoutMode: (mode: NavLayoutMode) => void;
  setHiddenSidebarItems: (items: SidebarHideableItem[]) => void;
  toggleSidebarItemVisibility: (item: SidebarHideableItem) => void;
  resetAppearance: () => void;
  resetAppIcon: () => void;
  resetWorkspaceDefaults: () => void;
  resetLanguageRegion: () => void;
  setZoomPercent: (zoom: number, options?: { silentError?: boolean }) => void;
  setHighContrast: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setStrongFocusRing: (enabled: boolean) => void;
  resetAccessibility: () => void;
  setCloseBehavior: (behavior: CloseBehavior, options?: { persist?: boolean }) => Promise<void>;
  setLaunchAtStartup: (enabled: boolean) => void;
  setLaunchMinimizedToTray: (enabled: boolean) => void;
  setWeekStartsOn: (day: WeekStartDay) => void;
  setTimeFormat: (fmt: TimeFormatPreference) => void;
  setDefaultStartupView: (view: DefaultStartupView) => void;
  setDefaultLayoutMode: (mode: LayoutMode) => void;
  setDefaultPriority: (prio: Priority) => void;
  setPriorityColor: (priority: Priority, rawHex: string) => void;
  resetPriorityColors: () => void;
  setCompletedTaskBehavior: (behavior: CompletedTaskBehavior) => void;
  setConfirmBeforeDelete: (enabled: boolean) => void;
  setTrashAutoPurgeDays: (days: TrashAutoPurgeDays) => void;
  resetGeneral: () => void;
  setLanguage: (nextLang: LanguageCode) => void;
  saveLanguageForNextLaunch: (nextLang: LanguageCode) => Promise<boolean>;
  toggleSidebarCollapsed: () => void;
  expandSidebarIfCollapsed: () => boolean;
  syncFromBootstrap: (
    settings: AppSettings,
    options?: { fromExternalSse?: boolean },
  ) => Promise<void>;
  applyRestored: (settings: AppSettings) => void;
  disposeTimers: () => void;
}

export function readInitialTheme(): {
  mode: ThemeMode;
  themeId: ThemeId;
  windowBackdrop: WindowBackdropKind;
  customThemeColor: string;
  themeGradient: GradientSpec;
  buttonTextColorMode: ButtonTextColorMode;
  customButtonTextColor: string;
  hasStoredPreference: boolean;
} {
  try {
    const savedMode = localStorage.getItem('agendamea-theme-mode');
    const savedId = localStorage.getItem('agendamea-theme-id');
    const savedBackdropRaw =
      localStorage.getItem('agendamea-window-backdrop') ??
      localStorage.getItem('agendamea-theme-backdrop');
    const savedCustom = normalizeHexColor(
      localStorage.getItem('agendamea-custom-theme-color') ?? '',
    );
    const savedGradRaw = localStorage.getItem('agendamea-theme-gradient');
    const savedGrad = savedGradRaw
      ? sanitizeGradientSpec(JSON.parse(savedGradRaw))
      : sanitizeGradientSpec(DEFAULT_GRADIENT);
    const savedBtnTextMode = sanitizeButtonTextColorMode(
      localStorage.getItem('agendamea-button-text-color-mode'),
    );
    const savedCustomBtnText =
      normalizeHexColor(localStorage.getItem('agendamea-custom-button-text-color') ?? '') ??
      '#000000';
    const hasMode = savedMode === 'light' || savedMode === 'dark' || savedMode === 'system';
    const hasId = Boolean(savedId);
    const hasExplicitBackdrop =
      savedBackdropRaw === 'acrylic' || savedBackdropRaw === 'mica' || savedBackdropRaw === 'none';
    const rawNormId = savedId ? normalizeThemeId(savedId) : 'gradient';
    const migratedBackdrop: WindowBackdropKind = hasExplicitBackdrop
      ? savedBackdropRaw
      : rawNormId === 'backdrop-acrylic'
        ? 'acrylic'
        : rawNormId === 'backdrop-mica'
          ? 'mica'
          : !hasId
            ? 'acrylic'
            : 'none';
    const cleanThemeId: ThemeId =
      rawNormId === 'backdrop-acrylic' || rawNormId === 'backdrop-mica'
        ? 'palette-black'
        : rawNormId;
    return {
      mode: savedMode === 'dark' ? 'dark' : savedMode === 'light' ? 'light' : 'system',
      themeId: cleanThemeId,
      windowBackdrop: migratedBackdrop,
      customThemeColor: savedCustom ?? '#1d4ed8',
      themeGradient: savedGrad,
      buttonTextColorMode: savedBtnTextMode,
      customButtonTextColor: savedCustomBtnText,
      hasStoredPreference: hasMode || hasId || hasExplicitBackdrop,
    };
  } catch {
    return {
      mode: 'system',
      themeId: 'gradient',
      windowBackdrop: 'acrylic',
      customThemeColor: '#1d4ed8',
      themeGradient: sanitizeGradientSpec(DEFAULT_GRADIENT),
      buttonTextColorMode: 'auto',
      customButtonTextColor: '#000000',
      hasStoredPreference: false,
    };
  }
}

function readInitialAccessibility(): {
  zoomPercent: number;
  highContrast: boolean;
  reducedMotion: boolean;
  strongFocusRing: boolean;
  listDensity: ListDensity;
} {
  try {
    const rawDensity = localStorage.getItem('agendamea-list-density');
    const listDensity: ListDensity =
      rawDensity === 'compact' || rawDensity === 'spacious' ? rawDensity : 'comfortable';
    return {
      zoomPercent: clampZoomPercent(localStorage.getItem('agendamea-zoom-percent') ?? 100),
      highContrast: localStorage.getItem('agendamea-high-contrast') === 'true',
      reducedMotion: localStorage.getItem('agendamea-reduced-motion') === 'true',
      strongFocusRing: localStorage.getItem('agendamea-strong-focus-ring') === 'true',
      listDensity,
    };
  } catch {
    return {
      zoomPercent: 100,
      highContrast: false,
      reducedMotion: false,
      strongFocusRing: false,
      listDensity: 'comfortable',
    };
  }
}

function readInitialAppIcon(): {
  appIconMode: AppIconMode;
  appIconPresetId: ColorThemePresetId;
  customIconColor: string;
  appIconGradient: GradientSpec;
} {
  try {
    const rawMode = localStorage.getItem('agendamea-app-icon-mode');
    const rawPreset = localStorage.getItem('agendamea-app-icon-preset');
    const rawCustom = normalizeHexColor(localStorage.getItem('agendamea-custom-icon-color') ?? '');
    const rawGrad = localStorage.getItem('agendamea-app-icon-gradient');
    return {
      appIconMode: isValidAppIconMode(rawMode) ? rawMode : 'match-theme',
      appIconPresetId: isValidColorPresetId(rawPreset) ? rawPreset : 'black',
      customIconColor: rawCustom ?? '#ad4040',
      appIconGradient: rawGrad
        ? sanitizeGradientSpec(JSON.parse(rawGrad))
        : sanitizeGradientSpec(DEFAULT_GRADIENT),
    };
  } catch {
    return {
      appIconMode: 'match-theme',
      appIconPresetId: 'black',
      customIconColor: '#ad4040',
      appIconGradient: sanitizeGradientSpec(DEFAULT_GRADIENT),
    };
  }
}

const VALID_HIDEABLE_SIDEBAR_ITEMS: readonly SidebarHideableItem[] = [
  'today',
  'overdue',
  'important',
  'completed',
  'categories',
] as const;

function sanitizeSearchBarMode(raw: unknown): SearchBarMode {
  return raw === 'topbar' ? 'topbar' : 'sidebar';
}

function sanitizeNavLayoutMode(raw: unknown): NavLayoutMode {
  return raw === 'tabs-topbar' || raw === 'categories-topbar' ? raw : 'sidebar';
}

function sanitizeHiddenSidebarItems(raw: unknown): SidebarHideableItem[] {
  if (!Array.isArray(raw)) return [];
  const out: SidebarHideableItem[] = [];
  for (const entry of raw) {
    if (
      typeof entry === 'string' &&
      (VALID_HIDEABLE_SIDEBAR_ITEMS as readonly string[]).includes(entry) &&
      !out.includes(entry as SidebarHideableItem)
    ) {
      out.push(entry as SidebarHideableItem);
    }
  }
  return out;
}

function readInitialNavigationPreferences(): {
  searchBarMode: SearchBarMode;
  navLayoutMode: NavLayoutMode;
  hiddenSidebarItems: SidebarHideableItem[];
} {
  try {
    const rawHidden = localStorage.getItem('agendamea-hidden-sidebar-items');
    return {
      searchBarMode: sanitizeSearchBarMode(localStorage.getItem('agendamea-search-bar-mode')),
      navLayoutMode: sanitizeNavLayoutMode(localStorage.getItem('agendamea-nav-layout-mode')),
      hiddenSidebarItems: rawHidden ? sanitizeHiddenSidebarItems(JSON.parse(rawHidden)) : [],
    };
  } catch {
    return {
      searchBarMode: 'sidebar',
      navLayoutMode: 'sidebar',
      hiddenSidebarItems: [],
    };
  }
}

function readInitialSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem('agendamea-sidebar-collapsed') === 'true';
  } catch {
    return false;
  }
}

function readInitialPriorityColors(): PriorityColors {
  try {
    const raw = localStorage.getItem('agendamea-priority-colors');
    if (raw) {
      return sanitizePriorityColors(JSON.parse(raw) as Partial<PriorityColors>);
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_PRIORITY_COLORS };
}

function buildDefaultModeProfile(overrides?: Partial<ModeThemeProfile>): ModeThemeProfile {
  return {
    themeId: overrides?.themeId ?? 'gradient',
    windowBackdrop: overrides?.windowBackdrop ?? 'acrylic',
    customThemeColor: overrides?.customThemeColor ?? '#1d4ed8',
    themeGradient: sanitizeGradientSpec(overrides?.themeGradient ?? DEFAULT_GRADIENT),
    buttonTextColorMode: overrides?.buttonTextColorMode ?? 'auto',
    customButtonTextColor: overrides?.customButtonTextColor ?? '#000000',
  };
}

function readInitialUiStylePreferences(fallbackProfile: ModeThemeProfile): {
  separateLightDarkThemes: boolean;
  lightThemeProfile: ModeThemeProfile;
  darkThemeProfile: ModeThemeProfile;
  uiFontFamily: UiFontFamily;
  uiFontSize: number;
  translucentSidebar: boolean;
  usePointerCursors: boolean;
  spellcheckEnabled: boolean;
  taskTitleLines: TaskTitleLinesOption;
  taskNoteLines: TaskNoteLinesOption;
} {
  try {
    const rawLight = localStorage.getItem('agendamea-light-theme-profile');
    const rawDark = localStorage.getItem('agendamea-dark-theme-profile');
    const translucentRaw = localStorage.getItem('agendamea-translucent-sidebar');
    const cursorRaw = localStorage.getItem('agendamea-use-pointer-cursors');
    const spellRaw = localStorage.getItem('agendamea-spellcheck-enabled');
    return {
      separateLightDarkThemes:
        localStorage.getItem('agendamea-separate-light-dark-themes') === 'true',
      lightThemeProfile: rawLight
        ? sanitizeModeThemeProfile(JSON.parse(rawLight), fallbackProfile)
        : buildDefaultModeProfile(fallbackProfile),
      darkThemeProfile: rawDark
        ? sanitizeModeThemeProfile(JSON.parse(rawDark), fallbackProfile)
        : buildDefaultModeProfile(fallbackProfile),
      uiFontFamily: sanitizeUiFontFamily(localStorage.getItem('agendamea-ui-font-family')),
      uiFontSize: clampUiFontSize(localStorage.getItem('agendamea-ui-font-size') ?? 14),
      translucentSidebar: translucentRaw !== 'false',
      usePointerCursors: cursorRaw !== 'false',
      spellcheckEnabled: spellRaw !== 'false',
      taskTitleLines: sanitizeTaskTitleLines(localStorage.getItem('agendamea-task-title-lines')),
      taskNoteLines: sanitizeTaskNoteLines(localStorage.getItem('agendamea-task-note-lines') ?? 1),
    };
  } catch {
    return {
      separateLightDarkThemes: false,
      lightThemeProfile: buildDefaultModeProfile(fallbackProfile),
      darkThemeProfile: buildDefaultModeProfile(fallbackProfile),
      uiFontFamily: 'default',
      uiFontSize: 14,
      translucentSidebar: true,
      usePointerCursors: true,
      spellcheckEnabled: true,
      taskTitleLines: 0,
      taskNoteLines: 1,
    };
  }
}

function buildInitialPreferencesState(): PreferencesStoreState {
  const initialTheme = readInitialTheme();
  const initialAccessibility = readInitialAccessibility();
  const initialAppIcon = readInitialAppIcon();
  const initialLang = readInitialLanguage();
  const baselineProfile = buildDefaultModeProfile({
    themeId: initialTheme.themeId,
    windowBackdrop: initialTheme.windowBackdrop,
    customThemeColor: initialTheme.customThemeColor,
    themeGradient: initialTheme.themeGradient,
    buttonTextColorMode: initialTheme.buttonTextColorMode,
    customButtonTextColor: initialTheme.customButtonTextColor,
  });
  const uiStyle = readInitialUiStylePreferences(baselineProfile);
  const navPrefs = readInitialNavigationPreferences();
  return {
    hydrated: false,
    themeMode: initialTheme.mode,
    themeId: initialTheme.themeId,
    windowBackdrop: initialTheme.windowBackdrop,
    customThemeColor: initialTheme.customThemeColor,
    themeGradient: initialTheme.themeGradient,
    buttonTextColorMode: initialTheme.buttonTextColorMode,
    customButtonTextColor: initialTheme.customButtonTextColor,
    separateLightDarkThemes: uiStyle.separateLightDarkThemes,
    lightThemeProfile: uiStyle.lightThemeProfile,
    darkThemeProfile: uiStyle.darkThemeProfile,
    uiFontFamily: uiStyle.uiFontFamily,
    uiFontSize: uiStyle.uiFontSize,
    translucentSidebar: uiStyle.translucentSidebar,
    usePointerCursors: uiStyle.usePointerCursors,
    spellcheckEnabled: uiStyle.spellcheckEnabled,
    taskTitleLines: uiStyle.taskTitleLines,
    taskNoteLines: uiStyle.taskNoteLines,
    appIconMode: initialAppIcon.appIconMode,
    appIconPresetId: initialAppIcon.appIconPresetId,
    customIconColor: initialAppIcon.customIconColor,
    appIconGradient: initialAppIcon.appIconGradient,
    listDensity: initialAccessibility.listDensity,
    showMenuCounts: true,
    searchBarMode: navPrefs.searchBarMode,
    navLayoutMode: navPrefs.navLayoutMode,
    hiddenSidebarItems: navPrefs.hiddenSidebarItems,
    zoomPercent: initialAccessibility.zoomPercent,
    highContrast: initialAccessibility.highContrast,
    reducedMotion: initialAccessibility.reducedMotion,
    strongFocusRing: initialAccessibility.strongFocusRing,
    closeBehavior: 'ask',
    launchAtStartup: false,
    launchMinimizedToTray: false,
    weekStartsOn: 'monday',
    timeFormat: '24h',
    defaultStartupView: 'all',
    defaultLayoutMode: 'list',
    defaultPriority: 'normal',
    priorityColors: readInitialPriorityColors(),
    completedTaskBehavior: 'bottom',
    confirmBeforeDelete: false,
    trashAutoPurgeDays: 30,
    language: initialLang.code,
    pendingLanguage: null,
    sidebarCollapsed: readInitialSidebarCollapsed(),
  };
}

export function createPreferencesStore(
  persistSettings: (patch: Partial<AppSettings>) => Promise<AppSettings> = (patch) =>
    api.updateSettings(patch),
  onError: (err: unknown) => void = (err) => reportStoreError(err),
): PreferencesStore {
  const initialLangCode = readInitialLanguage().code;
  const base = createSelectorStore<PreferencesStoreState>(buildInitialPreferencesState);

  let themeDirty = false;
  let sidebarDirty = false;
  let langDirty = false;
  let syncSeq = 0;
  let startupSyncSeq = 0;
  const dirtyFields = new Set<keyof PreferencesStoreState>();
  let customThemeSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let customButtonTextSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let customIconSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let themeGradientSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let iconGradientSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let priorityColorsSaveTimer: ReturnType<typeof setTimeout> | null = null;

  const getBridge = () => (typeof window !== 'undefined' ? window.agendameaWindow : undefined);

  const clearThemeTimers = (): void => {
    if (customThemeSaveTimer !== null) {
      clearTimeout(customThemeSaveTimer);
      customThemeSaveTimer = null;
    }
    if (customButtonTextSaveTimer !== null) {
      clearTimeout(customButtonTextSaveTimer);
      customButtonTextSaveTimer = null;
    }
    if (themeGradientSaveTimer !== null) {
      clearTimeout(themeGradientSaveTimer);
      themeGradientSaveTimer = null;
    }
  };

  const clearIconTimers = (): void => {
    if (customIconSaveTimer !== null) {
      clearTimeout(customIconSaveTimer);
      customIconSaveTimer = null;
    }
    if (iconGradientSaveTimer !== null) {
      clearTimeout(iconGradientSaveTimer);
      iconGradientSaveTimer = null;
    }
  };

  const disposeTimers = (): void => {
    clearThemeTimers();
    clearIconTimers();
    if (priorityColorsSaveTimer !== null) {
      clearTimeout(priorityColorsSaveTimer);
      priorityColorsSaveTimer = null;
    }
  };

  const markDirty = (...keys: Array<keyof PreferencesStoreState>): void => {
    for (const k of keys) dirtyFields.add(k);
  };

  const extractCurrentModeProfile = (s: PreferencesStoreState): ModeThemeProfile => ({
    themeId: s.themeId,
    windowBackdrop: s.windowBackdrop,
    customThemeColor: s.customThemeColor,
    themeGradient: sanitizeGradientSpec(s.themeGradient),
    buttonTextColorMode: s.buttonTextColorMode,
    customButtonTextColor: s.customButtonTextColor,
  });

  const isColorDraggingNow = (): boolean =>
    typeof document !== 'undefined' && document.documentElement.dataset.colorDragging === 'true';

  const buildActiveProfileMirror = (
    nextFields: Partial<ModeThemeProfile>,
    skipStorage = false,
  ): {
    statePatch: Partial<PreferencesStoreState>;
    persistPatch: Partial<AppSettings>;
  } => {
    const cur = base.getState();
    if (!cur.separateLightDarkThemes) {
      return { statePatch: {}, persistPatch: {} };
    }
    const eff = resolveEffectiveThemeMode(cur.themeMode);
    const updatedProfile: ModeThemeProfile = {
      ...extractCurrentModeProfile(cur),
      ...nextFields,
    };
    if (eff === 'dark') {
      markDirty('darkThemeProfile');
      if (!skipStorage) {
        safeSetLocalStorage('agendamea-dark-theme-profile', JSON.stringify(updatedProfile));
      }
      return {
        statePatch: { darkThemeProfile: updatedProfile },
        persistPatch: { darkThemeProfile: updatedProfile },
      };
    }
    markDirty('lightThemeProfile');
    if (!skipStorage) {
      safeSetLocalStorage('agendamea-light-theme-profile', JSON.stringify(updatedProfile));
    }
    return {
      statePatch: { lightThemeProfile: updatedProfile },
      persistPatch: { lightThemeProfile: updatedProfile },
    };
  };

  const setThemeMode = (nextMode: ThemeMode): void => {
    themeDirty = true;
    markDirty('themeMode');
    const prev = base.getState();
    if (prev.separateLightDarkThemes) {
      const prevEff = resolveEffectiveThemeMode(prev.themeMode);
      const nextEff = resolveEffectiveThemeMode(nextMode);
      const savedCurrent = extractCurrentModeProfile(prev);
      const nextLightProfile = prevEff === 'light' ? savedCurrent : prev.lightThemeProfile;
      const nextDarkProfile = prevEff === 'dark' ? savedCurrent : prev.darkThemeProfile;
      safeSetLocalStorage('agendamea-light-theme-profile', JSON.stringify(nextLightProfile));
      safeSetLocalStorage('agendamea-dark-theme-profile', JSON.stringify(nextDarkProfile));
      if (nextEff !== prevEff) {
        const target = nextEff === 'dark' ? nextDarkProfile : nextLightProfile;
        clearThemeTimers();
        markDirty(
          'themeId',
          'windowBackdrop',
          'customThemeColor',
          'themeGradient',
          'buttonTextColorMode',
          'customButtonTextColor',
          'lightThemeProfile',
          'darkThemeProfile',
        );
        safeSetLocalStorage('agendamea-window-backdrop', target.windowBackdrop);
        safeSetLocalStorage('agendamea-custom-theme-color', target.customThemeColor);
        safeSetLocalStorage('agendamea-theme-gradient', JSON.stringify(target.themeGradient));
        safeSetLocalStorage('agendamea-button-text-color-mode', target.buttonTextColorMode);
        safeSetLocalStorage('agendamea-custom-button-text-color', target.customButtonTextColor);
        base.patchState({
          themeMode: nextMode,
          lightThemeProfile: nextLightProfile,
          darkThemeProfile: nextDarkProfile,
          themeId: target.themeId,
          windowBackdrop: target.windowBackdrop,
          customThemeColor: target.customThemeColor,
          themeGradient: target.themeGradient,
          buttonTextColorMode: target.buttonTextColorMode,
          customButtonTextColor: target.customButtonTextColor,
        });
        void persistSettings({
          themeMode: nextMode,
          lightThemeProfile: nextLightProfile,
          darkThemeProfile: nextDarkProfile,
          themeId: target.themeId,
          windowBackdrop: target.windowBackdrop,
          customThemeColor: target.customThemeColor,
          themeGradient: target.themeGradient,
          buttonTextColorMode: target.buttonTextColorMode,
          customButtonTextColor: target.customButtonTextColor,
          themeCustomized: true,
        }).catch(onError);
        return;
      }
    }
    base.patchState({ themeMode: nextMode });
    void persistSettings({ themeMode: nextMode, themeCustomized: true }).catch(onError);
  };

  const applySystemModeProfileIfSeparate = (): void => {
    const cur = base.getState();
    if (!cur.separateLightDarkThemes || cur.themeMode !== 'system') return;
    const eff = resolveEffectiveThemeMode('system');
    const target = eff === 'dark' ? cur.darkThemeProfile : cur.lightThemeProfile;
    clearThemeTimers();
    base.patchState({
      themeId: target.themeId,
      windowBackdrop: target.windowBackdrop,
      customThemeColor: target.customThemeColor,
      themeGradient: target.themeGradient,
      buttonTextColorMode: target.buttonTextColorMode,
      customButtonTextColor: target.customButtonTextColor,
    });
    safeSetLocalStorage('agendamea-window-backdrop', target.windowBackdrop);
    safeSetLocalStorage('agendamea-custom-theme-color', target.customThemeColor);
    safeSetLocalStorage('agendamea-theme-gradient', JSON.stringify(target.themeGradient));
    safeSetLocalStorage('agendamea-button-text-color-mode', target.buttonTextColorMode);
    safeSetLocalStorage('agendamea-custom-button-text-color', target.customButtonTextColor);
  };

  const setSeparateLightDarkThemes = (enabled: boolean): void => {
    markDirty('separateLightDarkThemes');
    safeSetLocalStorage('agendamea-separate-light-dark-themes', String(enabled));
    if (enabled) {
      const cur = base.getState();
      const snapshot = extractCurrentModeProfile(cur);
      const eff = resolveEffectiveThemeMode(cur.themeMode);
      const nextLight = eff === 'light' ? snapshot : cur.lightThemeProfile;
      const nextDark = eff === 'dark' ? snapshot : cur.darkThemeProfile;
      markDirty('lightThemeProfile', 'darkThemeProfile');
      safeSetLocalStorage('agendamea-light-theme-profile', JSON.stringify(nextLight));
      safeSetLocalStorage('agendamea-dark-theme-profile', JSON.stringify(nextDark));
      base.patchState({
        separateLightDarkThemes: true,
        lightThemeProfile: nextLight,
        darkThemeProfile: nextDark,
      });
      void persistSettings({
        separateLightDarkThemes: true,
        lightThemeProfile: nextLight,
        darkThemeProfile: nextDark,
        themeCustomized: true,
      }).catch(onError);
      return;
    }
    base.patchState({ separateLightDarkThemes: false });
    void persistSettings({ separateLightDarkThemes: false }).catch(onError);
  };

  const setUiFontFamily = (rawFont: UiFontFamily): void => {
    const font = sanitizeUiFontFamily(rawFont);
    markDirty('uiFontFamily');
    base.patchState({ uiFontFamily: font });
    safeSetLocalStorage('agendamea-ui-font-family', font);
    void persistSettings({ uiFontFamily: font }).catch(onError);
  };

  const setUiFontSize = (rawSize: number): void => {
    const size = clampUiFontSize(rawSize);
    markDirty('uiFontSize');
    base.patchState({ uiFontSize: size });
    safeSetLocalStorage('agendamea-ui-font-size', String(size));
    void persistSettings({ uiFontSize: size }).catch(onError);
  };

  const setTranslucentSidebar = (enabled: boolean): void => {
    markDirty('translucentSidebar');
    base.patchState({ translucentSidebar: enabled });
    safeSetLocalStorage('agendamea-translucent-sidebar', String(enabled));
    void persistSettings({ translucentSidebar: enabled }).catch(onError);
  };

  const setUsePointerCursors = (enabled: boolean): void => {
    markDirty('usePointerCursors');
    base.patchState({ usePointerCursors: enabled });
    safeSetLocalStorage('agendamea-use-pointer-cursors', String(enabled));
    void persistSettings({ usePointerCursors: enabled }).catch(onError);
  };

  const setSpellcheckEnabled = (enabled: boolean): void => {
    markDirty('spellcheckEnabled');
    base.patchState({ spellcheckEnabled: enabled });
    safeSetLocalStorage('agendamea-spellcheck-enabled', String(enabled));
    void persistSettings({ spellcheckEnabled: enabled }).catch(onError);
  };

  const setTaskTitleLines = (rawLines: TaskTitleLinesOption): void => {
    const lines = sanitizeTaskTitleLines(rawLines);
    markDirty('taskTitleLines');
    base.patchState({ taskTitleLines: lines });
    safeSetLocalStorage('agendamea-task-title-lines', String(lines));
    void persistSettings({ taskTitleLines: lines }).catch(onError);
  };

  const setTaskNoteLines = (rawLines: TaskNoteLinesOption): void => {
    const lines = sanitizeTaskNoteLines(rawLines);
    markDirty('taskNoteLines');
    base.patchState({ taskNoteLines: lines });
    safeSetLocalStorage('agendamea-task-note-lines', String(lines));
    void persistSettings({ taskNoteLines: lines }).catch(onError);
  };

  const setWindowBackdrop = (rawBackdrop: WindowBackdropKind): void => {
    const nextBackdrop = sanitizeWindowBackdrop(rawBackdrop);
    // VA-05: Never persist glass/mica while High Contrast enforces Opaque
    if (base.getState().highContrast && nextBackdrop !== 'none') {
      return;
    }
    themeDirty = true;
    markDirty('windowBackdrop');
    const mirror = buildActiveProfileMirror({ windowBackdrop: nextBackdrop });
    base.patchState({ windowBackdrop: nextBackdrop, ...mirror.statePatch });
    safeSetLocalStorage('agendamea-window-backdrop', nextBackdrop);
    void persistSettings({
      windowBackdrop: nextBackdrop,
      ...mirror.persistPatch,
      themeCustomized: true,
    }).catch(onError);
  };

  const setThemeId = (rawId: ThemeId): void => {
    const normalized = normalizeThemeId(rawId);
    if (normalized === 'backdrop-acrylic' || normalized === 'backdrop-mica') {
      setWindowBackdrop(normalized === 'backdrop-acrylic' ? 'acrylic' : 'mica');
      return;
    }
    clearThemeTimers();
    const nextId = normalized;
    themeDirty = true;
    markDirty('themeId');
    const prev = base.getState();

    // Spec 4.7 Cycle Guard: match-icon <-> match-theme
    if (nextId === 'match-icon' && prev.appIconMode === 'match-theme') {
      const iconPatch: Partial<PreferencesStoreState> = {};
      const persistPatch: Partial<AppSettings> = { themeId: 'match-icon', themeCustomized: true };
      if (prev.themeId === 'gradient') {
        const cleanGrad = sanitizeGradientSpec(prev.themeGradient);
        iconPatch.appIconMode = 'gradient';
        iconPatch.appIconGradient = cleanGrad;
        persistPatch.appIconMode = 'gradient';
        persistPatch.appIconGradient = cleanGrad;
        markDirty('appIconMode', 'appIconGradient');
        safeSetLocalStorage('agendamea-app-icon-mode', 'gradient');
        safeSetLocalStorage('agendamea-app-icon-gradient', JSON.stringify(cleanGrad));
      } else if (prev.themeId === 'custom') {
        iconPatch.appIconMode = 'custom';
        iconPatch.customIconColor = prev.customThemeColor;
        persistPatch.appIconMode = 'custom';
        persistPatch.customIconColor = prev.customThemeColor;
        markDirty('appIconMode', 'customIconColor');
        safeSetLocalStorage('agendamea-app-icon-mode', 'custom');
        safeSetLocalStorage('agendamea-custom-icon-color', prev.customThemeColor);
      } else {
        const preset = getColorPreset(prev.themeId);
        iconPatch.appIconMode = 'preset';
        iconPatch.appIconPresetId = preset.id;
        persistPatch.appIconMode = 'preset';
        persistPatch.appIconPresetId = preset.id;
        markDirty('appIconMode', 'appIconPresetId');
        safeSetLocalStorage('agendamea-app-icon-mode', 'preset');
        safeSetLocalStorage('agendamea-app-icon-preset', preset.id);
      }
      safeSetLocalStorage('agendamea-theme-id', 'match-icon');
      const mirror = buildActiveProfileMirror({ themeId: 'match-icon' });
      base.patchState({ ...iconPatch, ...mirror.statePatch, themeId: 'match-icon' });
      void persistSettings({ ...persistPatch, ...mirror.persistPatch }).catch(onError);
      return;
    }

    const mirror = buildActiveProfileMirror({ themeId: nextId });
    base.patchState({ themeId: nextId, ...mirror.statePatch });
    void persistSettings({ themeId: nextId, ...mirror.persistPatch, themeCustomized: true }).catch(
      onError,
    );
  };

  const setCustomThemeColor = (rawHex: string): void => {
    const norm = normalizeHexColor(rawHex);
    if (!norm) return;
    const dragging = isColorDraggingNow();
    themeDirty = true;
    markDirty('customThemeColor', 'themeId');
    const mirror = buildActiveProfileMirror(
      { customThemeColor: norm, themeId: 'custom' },
      dragging,
    );
    base.patchState({ customThemeColor: norm, themeId: 'custom', ...mirror.statePatch });
    if (!dragging) {
      safeSetLocalStorage('agendamea-custom-theme-color', norm);
    }
    if (customThemeSaveTimer !== null) clearTimeout(customThemeSaveTimer);
    customThemeSaveTimer = setTimeout(() => {
      customThemeSaveTimer = null;
      safeSetLocalStorage('agendamea-custom-theme-color', norm);
      if (mirror.persistPatch.darkThemeProfile) {
        safeSetLocalStorage(
          'agendamea-dark-theme-profile',
          JSON.stringify(mirror.persistPatch.darkThemeProfile),
        );
      }
      if (mirror.persistPatch.lightThemeProfile) {
        safeSetLocalStorage(
          'agendamea-light-theme-profile',
          JSON.stringify(mirror.persistPatch.lightThemeProfile),
        );
      }
      void persistSettings({
        themeId: 'custom',
        customThemeColor: norm,
        ...mirror.persistPatch,
        themeCustomized: true,
      }).catch(onError);
    }, 220);
  };

  const setThemeGradient = (spec: GradientSpec, activate = true): void => {
    const clean = sanitizeGradientSpec(spec);
    themeDirty = true;
    markDirty('themeGradient', ...(activate ? (['themeId'] as const) : []));
    const mirror = buildActiveProfileMirror({
      themeGradient: clean,
      ...(activate ? { themeId: 'gradient' as ThemeId } : {}),
    });
    base.patchState({
      themeGradient: clean,
      ...(activate ? { themeId: 'gradient' } : {}),
      ...mirror.statePatch,
    });
    safeSetLocalStorage('agendamea-theme-gradient', JSON.stringify(clean));
    if (themeGradientSaveTimer !== null) clearTimeout(themeGradientSaveTimer);
    themeGradientSaveTimer = setTimeout(() => {
      themeGradientSaveTimer = null;
      void persistSettings({
        themeGradient: clean,
        ...(activate ? { themeId: 'gradient' } : {}),
        ...mirror.persistPatch,
        themeCustomized: true,
      }).catch(onError);
    }, 220);
  };

  const setButtonTextColorMode = (rawMode: ButtonTextColorMode): void => {
    const nextMode = sanitizeButtonTextColorMode(rawMode);
    if (customButtonTextSaveTimer !== null) {
      clearTimeout(customButtonTextSaveTimer);
      customButtonTextSaveTimer = null;
    }
    themeDirty = true;
    markDirty('buttonTextColorMode');
    const mirror = buildActiveProfileMirror({ buttonTextColorMode: nextMode });
    base.patchState({ buttonTextColorMode: nextMode, ...mirror.statePatch });
    safeSetLocalStorage('agendamea-button-text-color-mode', nextMode);
    void persistSettings({
      buttonTextColorMode: nextMode,
      ...mirror.persistPatch,
      themeCustomized: true,
    }).catch(onError);
  };

  const setCustomButtonTextColor = (rawHex: string): void => {
    const norm = normalizeHexColor(rawHex);
    if (!norm) return;
    const dragging = isColorDraggingNow();
    themeDirty = true;
    markDirty('buttonTextColorMode', 'customButtonTextColor');
    const mirror = buildActiveProfileMirror(
      {
        buttonTextColorMode: 'custom',
        customButtonTextColor: norm,
      },
      dragging,
    );
    base.patchState({
      buttonTextColorMode: 'custom',
      customButtonTextColor: norm,
      ...mirror.statePatch,
    });
    if (!dragging) {
      safeSetLocalStorage('agendamea-button-text-color-mode', 'custom');
      safeSetLocalStorage('agendamea-custom-button-text-color', norm);
    }
    if (customButtonTextSaveTimer !== null) clearTimeout(customButtonTextSaveTimer);
    customButtonTextSaveTimer = setTimeout(() => {
      customButtonTextSaveTimer = null;
      safeSetLocalStorage('agendamea-button-text-color-mode', 'custom');
      safeSetLocalStorage('agendamea-custom-button-text-color', norm);
      void persistSettings({
        buttonTextColorMode: 'custom',
        customButtonTextColor: norm,
        ...mirror.persistPatch,
        themeCustomized: true,
      }).catch(onError);
    }, 220);
  };

  const setAppIconMode = (nextMode: AppIconMode): void => {
    clearIconTimers();
    markDirty('appIconMode');
    const prev = base.getState();

    // Spec 4.7 Cycle Guard: match-theme <-> match-icon
    if (nextMode === 'match-theme' && prev.themeId === 'match-icon') {
      themeDirty = true;
      const themePatch: Partial<PreferencesStoreState> = {};
      const persistPatch: Partial<AppSettings> = {
        appIconMode: 'match-theme',
        themeCustomized: true,
      };
      if (prev.appIconMode === 'gradient') {
        const cleanGrad = sanitizeGradientSpec(prev.appIconGradient);
        themePatch.themeId = 'gradient';
        themePatch.themeGradient = cleanGrad;
        persistPatch.themeId = 'gradient';
        persistPatch.themeGradient = cleanGrad;
        markDirty('themeId', 'themeGradient');
        safeSetLocalStorage('agendamea-theme-id', 'gradient');
        safeSetLocalStorage('agendamea-theme-gradient', JSON.stringify(cleanGrad));
      } else if (prev.appIconMode === 'custom') {
        themePatch.themeId = 'custom';
        themePatch.customThemeColor = prev.customIconColor;
        persistPatch.themeId = 'custom';
        persistPatch.customThemeColor = prev.customIconColor;
        markDirty('themeId', 'customThemeColor');
        safeSetLocalStorage('agendamea-theme-id', 'custom');
        safeSetLocalStorage('agendamea-custom-theme-color', prev.customIconColor);
      } else {
        const preset = getColorPreset(prev.appIconPresetId);
        themePatch.themeId = `palette-${preset.id}`;
        persistPatch.themeId = themePatch.themeId;
        markDirty('themeId');
        safeSetLocalStorage('agendamea-theme-id', themePatch.themeId);
      }
      base.patchState({ ...themePatch, appIconMode: 'match-theme' });
      safeSetLocalStorage('agendamea-app-icon-mode', 'match-theme');
      void persistSettings(persistPatch).catch(onError);
      return;
    }

    base.patchState({ appIconMode: nextMode });
    safeSetLocalStorage('agendamea-app-icon-mode', nextMode);
    void persistSettings({ appIconMode: nextMode }).catch(onError);
  };

  const setAppIconPresetId = (presetId: ColorThemePresetId): void => {
    if (!isValidColorPresetId(presetId)) return;
    clearIconTimers();
    markDirty('appIconMode', 'appIconPresetId');
    base.patchState({ appIconMode: 'preset', appIconPresetId: presetId });
    safeSetLocalStorage('agendamea-app-icon-mode', 'preset');
    safeSetLocalStorage('agendamea-app-icon-preset', presetId);
    void persistSettings({ appIconMode: 'preset', appIconPresetId: presetId }).catch(onError);
  };

  const setCustomIconColor = (rawHex: string): void => {
    const norm = normalizeHexColor(rawHex);
    if (!norm) return;
    markDirty('customIconColor', 'appIconMode');
    base.patchState({ customIconColor: norm, appIconMode: 'custom' });
    safeSetLocalStorage('agendamea-app-icon-mode', 'custom');
    safeSetLocalStorage('agendamea-custom-icon-color', norm);
    if (customIconSaveTimer !== null) clearTimeout(customIconSaveTimer);
    customIconSaveTimer = setTimeout(() => {
      customIconSaveTimer = null;
      void persistSettings({ appIconMode: 'custom', customIconColor: norm }).catch(onError);
    }, 220);
  };

  const setAppIconGradient = (spec: GradientSpec, activate = true): void => {
    const clean = sanitizeGradientSpec(spec);
    markDirty('appIconGradient', ...(activate ? (['appIconMode'] as const) : []));
    base.patchState({
      appIconGradient: clean,
      ...(activate ? { appIconMode: 'gradient' } : {}),
    });
    safeSetLocalStorage('agendamea-app-icon-gradient', JSON.stringify(clean));
    if (activate) safeSetLocalStorage('agendamea-app-icon-mode', 'gradient');
    if (iconGradientSaveTimer !== null) clearTimeout(iconGradientSaveTimer);
    iconGradientSaveTimer = setTimeout(() => {
      iconGradientSaveTimer = null;
      void persistSettings({
        appIconGradient: clean,
        ...(activate ? { appIconMode: 'gradient' } : {}),
      }).catch(onError);
    }, 220);
  };

  const setListDensity = (density: ListDensity): void => {
    markDirty('listDensity');
    base.patchState({ listDensity: density });
    safeSetLocalStorage('agendamea-list-density', density);
    void persistSettings({ listDensity: density }).catch(onError);
  };

  const setShowMenuCounts = (enabled: boolean): void => {
    markDirty('showMenuCounts');
    base.patchState({ showMenuCounts: enabled });
    void persistSettings({ showMenuCounts: enabled }).catch(onError);
  };

  const setSearchBarMode = (rawMode: SearchBarMode): void => {
    const mode = sanitizeSearchBarMode(rawMode);
    markDirty('searchBarMode');
    base.patchState({ searchBarMode: mode });
    safeSetLocalStorage('agendamea-search-bar-mode', mode);
    void persistSettings({ searchBarMode: mode }).catch(onError);
  };

  const setNavLayoutMode = (rawMode: NavLayoutMode): void => {
    const mode = sanitizeNavLayoutMode(rawMode);
    markDirty('navLayoutMode');
    base.patchState({ navLayoutMode: mode });
    safeSetLocalStorage('agendamea-nav-layout-mode', mode);
    void persistSettings({ navLayoutMode: mode }).catch(onError);
  };

  const setHiddenSidebarItems = (rawItems: SidebarHideableItem[]): void => {
    const clean = sanitizeHiddenSidebarItems(rawItems);
    markDirty('hiddenSidebarItems');
    base.patchState({ hiddenSidebarItems: clean });
    safeSetLocalStorage('agendamea-hidden-sidebar-items', JSON.stringify(clean));
    void persistSettings({ hiddenSidebarItems: clean }).catch(onError);
  };

  const toggleSidebarItemVisibility = (item: SidebarHideableItem): void => {
    const cur = base.getState().hiddenSidebarItems;
    const exists = cur.includes(item);
    const next = exists ? cur.filter((x) => x !== item) : [...cur, item];
    setHiddenSidebarItems(next);
  };

  const resetAppearance = (): void => {
    clearThemeTimers();
    themeDirty = true;
    markDirty(
      'themeMode',
      'themeId',
      'windowBackdrop',
      'customThemeColor',
      'themeGradient',
      'buttonTextColorMode',
      'customButtonTextColor',
      'separateLightDarkThemes',
      'lightThemeProfile',
      'darkThemeProfile',
      'uiFontFamily',
      'uiFontSize',
      'translucentSidebar',
      'usePointerCursors',
    );
    const defGrad = sanitizeGradientSpec(DEFAULT_GRADIENT);
    const defProfile = buildDefaultModeProfile({ themeGradient: defGrad });
    base.patchState({
      themeMode: 'system',
      themeId: 'gradient',
      windowBackdrop: 'acrylic',
      customThemeColor: '#1d4ed8',
      themeGradient: defGrad,
      buttonTextColorMode: 'auto',
      customButtonTextColor: '#000000',
      separateLightDarkThemes: false,
      lightThemeProfile: defProfile,
      darkThemeProfile: defProfile,
      uiFontFamily: 'default',
      uiFontSize: 14,
      translucentSidebar: true,
      usePointerCursors: true,
    });
    safeSetLocalStorage('agendamea-window-backdrop', 'acrylic');
    safeSetLocalStorage('agendamea-custom-theme-color', '#1d4ed8');
    safeSetLocalStorage('agendamea-theme-gradient', JSON.stringify(defGrad));
    safeSetLocalStorage('agendamea-button-text-color-mode', 'auto');
    safeSetLocalStorage('agendamea-custom-button-text-color', '#000000');
    safeSetLocalStorage('agendamea-separate-light-dark-themes', 'false');
    safeSetLocalStorage('agendamea-light-theme-profile', JSON.stringify(defProfile));
    safeSetLocalStorage('agendamea-dark-theme-profile', JSON.stringify(defProfile));
    safeSetLocalStorage('agendamea-ui-font-family', 'default');
    safeSetLocalStorage('agendamea-ui-font-size', '14');
    safeSetLocalStorage('agendamea-translucent-sidebar', 'true');
    safeSetLocalStorage('agendamea-use-pointer-cursors', 'true');
    void persistSettings({
      themeMode: 'system',
      themeId: 'gradient',
      windowBackdrop: 'acrylic',
      customThemeColor: '#1d4ed8',
      themeGradient: defGrad,
      buttonTextColorMode: 'auto',
      customButtonTextColor: '#000000',
      separateLightDarkThemes: false,
      lightThemeProfile: defProfile,
      darkThemeProfile: defProfile,
      uiFontFamily: 'default',
      uiFontSize: 14,
      translucentSidebar: true,
      usePointerCursors: true,
    }).catch(onError);
  };

  const resetAppIcon = (): void => {
    clearIconTimers();
    markDirty('appIconMode', 'appIconPresetId', 'customIconColor', 'appIconGradient');
    const defGrad = sanitizeGradientSpec(DEFAULT_GRADIENT);
    base.patchState({
      appIconMode: 'match-theme',
      appIconPresetId: 'black',
      customIconColor: '#ad4040',
      appIconGradient: defGrad,
    });
    safeSetLocalStorage('agendamea-app-icon-mode', 'match-theme');
    safeSetLocalStorage('agendamea-app-icon-preset', 'black');
    safeSetLocalStorage('agendamea-custom-icon-color', '#ad4040');
    safeSetLocalStorage('agendamea-app-icon-gradient', JSON.stringify(defGrad));
    void persistSettings({
      appIconMode: 'match-theme',
      appIconPresetId: 'black',
      customIconColor: '#ad4040',
      appIconGradient: defGrad,
    }).catch(onError);
  };

  const resetWorkspaceDefaults = (): void => {
    if (priorityColorsSaveTimer !== null) {
      clearTimeout(priorityColorsSaveTimer);
      priorityColorsSaveTimer = null;
    }
    markDirty(
      'listDensity',
      'showMenuCounts',
      'searchBarMode',
      'navLayoutMode',
      'hiddenSidebarItems',
      'defaultStartupView',
      'defaultLayoutMode',
      'defaultPriority',
      'priorityColors',
      'completedTaskBehavior',
      'spellcheckEnabled',
      'taskTitleLines',
      'taskNoteLines',
    );
    const defaultColors = { ...DEFAULT_PRIORITY_COLORS };
    base.patchState({
      listDensity: 'comfortable',
      showMenuCounts: true,
      searchBarMode: 'sidebar',
      navLayoutMode: 'sidebar',
      hiddenSidebarItems: [],
      defaultStartupView: 'all',
      defaultLayoutMode: 'list',
      defaultPriority: 'normal',
      priorityColors: defaultColors,
      completedTaskBehavior: 'bottom',
      spellcheckEnabled: true,
      taskTitleLines: 0,
      taskNoteLines: 1,
    });
    safeSetLocalStorage('agendamea-search-bar-mode', 'sidebar');
    safeSetLocalStorage('agendamea-nav-layout-mode', 'sidebar');
    safeSetLocalStorage('agendamea-hidden-sidebar-items', '[]');
    safeSetLocalStorage('agendamea-priority-colors', JSON.stringify(defaultColors));
    safeSetLocalStorage('agendamea-spellcheck-enabled', 'true');
    safeSetLocalStorage('agendamea-task-title-lines', '0');
    safeSetLocalStorage('agendamea-task-note-lines', '1');
    void persistSettings({
      listDensity: 'comfortable',
      showMenuCounts: true,
      searchBarMode: 'sidebar',
      navLayoutMode: 'sidebar',
      hiddenSidebarItems: [],
      defaultStartupView: 'all',
      defaultLayoutMode: 'list',
      defaultPriority: 'normal',
      priorityColors: defaultColors,
      completedTaskBehavior: 'bottom',
      spellcheckEnabled: true,
      taskTitleLines: 0,
      taskNoteLines: 1,
    }).catch(onError);
  };

  const resetLanguageRegion = (): void => {
    markDirty('weekStartsOn', 'timeFormat');
    base.patchState({
      weekStartsOn: 'monday',
      timeFormat: '24h',
    });
    void persistSettings({
      weekStartsOn: 'monday',
      timeFormat: '24h',
    }).catch(onError);
  };

  const setZoomPercent = (nextZoom: number, options?: { silentError?: boolean }): void => {
    const clamped = clampZoomPercent(nextZoom);
    markDirty('zoomPercent');
    base.patchState({ zoomPercent: clamped });
    void persistSettings({ zoomPercent: clamped }).catch((err) => {
      if (!options?.silentError) onError(err);
    });
  };

  const setHighContrast = (enabled: boolean): void => {
    markDirty('highContrast');
    base.patchState({ highContrast: enabled });
    void persistSettings({ highContrast: enabled }).catch(onError);
  };

  const setReducedMotion = (enabled: boolean): void => {
    markDirty('reducedMotion');
    base.patchState({ reducedMotion: enabled });
    void persistSettings({ reducedMotion: enabled }).catch(onError);
  };

  const setStrongFocusRing = (enabled: boolean): void => {
    markDirty('strongFocusRing');
    base.patchState({ strongFocusRing: enabled });
    void persistSettings({ strongFocusRing: enabled }).catch(onError);
  };

  const resetAccessibility = (): void => {
    markDirty('zoomPercent', 'highContrast', 'reducedMotion', 'strongFocusRing');
    base.patchState({
      zoomPercent: 100,
      highContrast: false,
      reducedMotion: false,
      strongFocusRing: false,
    });
    void persistSettings({
      zoomPercent: 100,
      highContrast: false,
      reducedMotion: false,
      strongFocusRing: false,
    }).catch(onError);
  };

  const setCloseBehavior = async (
    nextBehavior: CloseBehavior,
    options?: { persist?: boolean },
  ): Promise<void> => {
    markDirty('closeBehavior');
    base.patchState({ closeBehavior: nextBehavior });
    await getBridge()
      ?.setCloseBehavior?.(nextBehavior)
      ?.catch(() => {
        /* ignore */
      });
    if (options?.persist === false) return;
    try {
      await persistSettings({ closeBehavior: nextBehavior });
    } catch (err) {
      onError(err);
    }
  };

  const setLaunchAtStartup = (enabled: boolean): void => {
    markDirty('launchAtStartup');
    base.patchState({ launchAtStartup: enabled });
    const bridge = getBridge();
    const minimized = base.getState().launchMinimizedToTray;
    if (!bridge?.setLaunchAtStartup) {
      void persistSettings({ launchAtStartup: enabled }).catch(onError);
      return;
    }
    const seq = ++startupSyncSeq;
    void bridge.setLaunchAtStartup(enabled, minimized).then(
      (res) => {
        if (seq !== startupSyncSeq) return;
        const applied = typeof res?.launchAtStartup === 'boolean' ? res.launchAtStartup : enabled;
        if (applied !== base.getState().launchAtStartup) {
          markDirty('launchAtStartup');
          base.patchState({ launchAtStartup: applied });
        }
        void persistSettings({ launchAtStartup: applied }).catch(onError);
      },
      () => {
        if (seq !== startupSyncSeq) return;
        void persistSettings({ launchAtStartup: enabled }).catch(onError);
      },
    );
  };

  const setLaunchMinimizedToTray = (enabled: boolean): void => {
    markDirty('launchMinimizedToTray');
    base.patchState({ launchMinimizedToTray: enabled });
    void getBridge()
      ?.setLaunchAtStartup?.(base.getState().launchAtStartup, enabled)
      ?.catch(() => {
        /* ignore */
      });
    void persistSettings({ launchMinimizedToTray: enabled }).catch(onError);
  };

  const setWeekStartsOn = (day: WeekStartDay): void => {
    markDirty('weekStartsOn');
    base.patchState({ weekStartsOn: day });
    void persistSettings({ weekStartsOn: day }).catch(onError);
  };

  const setTimeFormat = (fmt: TimeFormatPreference): void => {
    markDirty('timeFormat');
    base.patchState({ timeFormat: fmt });
    void persistSettings({ timeFormat: fmt }).catch(onError);
  };

  const setDefaultStartupView = (view: DefaultStartupView): void => {
    markDirty('defaultStartupView');
    base.patchState({ defaultStartupView: view });
    void persistSettings({ defaultStartupView: view }).catch(onError);
  };

  const setDefaultLayoutMode = (mode: LayoutMode): void => {
    markDirty('defaultLayoutMode');
    base.patchState({ defaultLayoutMode: mode });
    void persistSettings({ defaultLayoutMode: mode }).catch(onError);
  };

  const setDefaultPriority = (prio: Priority): void => {
    markDirty('defaultPriority');
    base.patchState({ defaultPriority: prio });
    void persistSettings({ defaultPriority: prio }).catch(onError);
  };

  const setPriorityColor = (priority: Priority, rawHex: string): void => {
    const norm = normalizeHexColor(rawHex);
    if (!norm) return;
    const prev = base.getState().priorityColors;
    if (prev[priority] === norm) return;
    markDirty('priorityColors');
    const next: PriorityColors = { ...prev, [priority]: norm };
    base.patchState({ priorityColors: next });
    safeSetLocalStorage('agendamea-priority-colors', JSON.stringify(next));
    if (priorityColorsSaveTimer !== null) clearTimeout(priorityColorsSaveTimer);
    priorityColorsSaveTimer = setTimeout(() => {
      priorityColorsSaveTimer = null;
      void persistSettings({ priorityColors: next }).catch(onError);
    }, 180);
  };

  const resetPriorityColors = (): void => {
    if (priorityColorsSaveTimer !== null) {
      clearTimeout(priorityColorsSaveTimer);
      priorityColorsSaveTimer = null;
    }
    markDirty('priorityColors');
    const defaultColors: PriorityColors = { ...DEFAULT_PRIORITY_COLORS };
    base.patchState({ priorityColors: defaultColors });
    safeSetLocalStorage('agendamea-priority-colors', JSON.stringify(defaultColors));
    void persistSettings({ priorityColors: defaultColors }).catch(onError);
  };

  const setCompletedTaskBehavior = (behavior: CompletedTaskBehavior): void => {
    markDirty('completedTaskBehavior');
    base.patchState({ completedTaskBehavior: behavior });
    void persistSettings({ completedTaskBehavior: behavior }).catch(onError);
  };

  const setConfirmBeforeDelete = (enabled: boolean): void => {
    markDirty('confirmBeforeDelete');
    base.patchState({ confirmBeforeDelete: enabled });
    void persistSettings({ confirmBeforeDelete: enabled }).catch(onError);
  };

  const setTrashAutoPurgeDays = (days: TrashAutoPurgeDays): void => {
    markDirty('trashAutoPurgeDays');
    base.patchState({ trashAutoPurgeDays: days });
    void persistSettings({ trashAutoPurgeDays: days }).catch(onError);
  };

  const resetGeneral = (): void => {
    if (priorityColorsSaveTimer !== null) {
      clearTimeout(priorityColorsSaveTimer);
      priorityColorsSaveTimer = null;
    }
    markDirty(
      'closeBehavior',
      'launchAtStartup',
      'launchMinimizedToTray',
      'weekStartsOn',
      'timeFormat',
      'defaultStartupView',
      'defaultLayoutMode',
      'defaultPriority',
      'priorityColors',
      'completedTaskBehavior',
      'confirmBeforeDelete',
      'trashAutoPurgeDays',
    );
    const defaultColors: PriorityColors = { ...DEFAULT_PRIORITY_COLORS };
    base.patchState({
      closeBehavior: 'ask',
      launchAtStartup: false,
      launchMinimizedToTray: false,
      weekStartsOn: 'monday',
      timeFormat: '24h',
      defaultStartupView: 'all',
      defaultLayoutMode: 'list',
      defaultPriority: 'normal',
      priorityColors: defaultColors,
      completedTaskBehavior: 'bottom',
      confirmBeforeDelete: false,
      trashAutoPurgeDays: 30,
    });
    safeSetLocalStorage('agendamea-priority-colors', JSON.stringify(defaultColors));
    void getBridge()
      ?.setCloseBehavior?.('ask')
      ?.catch(() => {
        /* ignore bridge IPC error */
      });
    void getBridge()
      ?.setLaunchAtStartup?.(false, false)
      ?.catch(() => {
        /* ignore bridge IPC error */
      });
    void persistSettings({
      closeBehavior: 'ask',
      launchAtStartup: false,
      launchMinimizedToTray: false,
      weekStartsOn: 'monday',
      timeFormat: '24h',
      defaultStartupView: 'all',
      defaultLayoutMode: 'list',
      defaultPriority: 'normal',
      priorityColors: defaultColors,
      completedTaskBehavior: 'bottom',
      confirmBeforeDelete: false,
      trashAutoPurgeDays: 30,
    }).catch(onError);
  };

  const setLanguage = (nextLang: LanguageCode): void => {
    langDirty = true;
    base.patchState({ language: nextLang, pendingLanguage: null });
    safeSetLocalStorage('agendamea-language', nextLang);
    safeSetLocalStorage('agendamea-language-customized', 'true');
    safeRemoveLocalStorage('agendamea-app-title');
    void persistSettings({ language: nextLang }).catch(onError);
  };

  const saveLanguageForNextLaunch = async (nextLang: LanguageCode): Promise<boolean> => {
    langDirty = true;
    const activeLang = base.getState().language;
    base.patchState({
      pendingLanguage: nextLang === activeLang ? null : nextLang,
    });
    safeSetLocalStorage('agendamea-language', nextLang);
    safeSetLocalStorage('agendamea-language-customized', 'true');
    safeRemoveLocalStorage('agendamea-app-title');
    try {
      await persistSettings({ language: nextLang });
      return true;
    } catch (err) {
      onError(err);
      return false;
    }
  };

  const toggleSidebarCollapsed = (): void => {
    sidebarDirty = true;
    const next = !base.getState().sidebarCollapsed;
    base.patchState({ sidebarCollapsed: next });
    safeSetLocalStorage('agendamea-sidebar-collapsed', String(next));
    void persistSettings({ sidebarCollapsed: next }).catch(() => {
      /* ignore transient sidebar persist error */
    });
  };

  const expandSidebarIfCollapsed = (): boolean => {
    if (!base.getState().sidebarCollapsed) return false;
    sidebarDirty = true;
    base.patchState({ sidebarCollapsed: false });
    safeSetLocalStorage('agendamea-sidebar-collapsed', 'false');
    void persistSettings({ sidebarCollapsed: false }).catch(() => {
      /* ignore transient sidebar persist error */
    });
    return true;
  };

  const syncFromBootstrap = async (
    settings: AppSettings,
    options?: { fromExternalSse?: boolean },
  ): Promise<void> => {
    const reqSeq = ++syncSeq;
    const fromExternalSse = Boolean(options?.fromExternalSse);
    if (fromExternalSse) {
      dirtyFields.clear();
    }
    const patch: Partial<PreferencesStoreState> = {};

    // VA-02: Always sync authoritative appearance fields from DB bootstrap (dirtyFields protects
    // in-flight local edits), resetting omitted DB fields to canonical defaults so stale localStorage
    // never resurrects after DB resets, older backups, or profile swaps.
    const nextCustomThemeColor =
      (settings.customThemeColor ? normalizeHexColor(settings.customThemeColor) : null) ??
      '#1d4ed8';
    patch.customThemeColor = nextCustomThemeColor;
    if (!dirtyFields.has('customThemeColor')) {
      safeSetLocalStorage('agendamea-custom-theme-color', nextCustomThemeColor);
    }

    const nextThemeGradient = sanitizeGradientSpec(settings.themeGradient);
    patch.themeGradient = nextThemeGradient;
    if (!dirtyFields.has('themeGradient')) {
      safeSetLocalStorage('agendamea-theme-gradient', JSON.stringify(nextThemeGradient));
    }

    const cleanBtnMode = sanitizeButtonTextColorMode(settings.buttonTextColorMode);
    patch.buttonTextColorMode = cleanBtnMode;
    if (!dirtyFields.has('buttonTextColorMode')) {
      safeSetLocalStorage('agendamea-button-text-color-mode', cleanBtnMode);
    }

    const nextCustomBtnText =
      (settings.customButtonTextColor ? normalizeHexColor(settings.customButtonTextColor) : null) ??
      '#000000';
    patch.customButtonTextColor = nextCustomBtnText;
    if (!dirtyFields.has('customButtonTextColor')) {
      safeSetLocalStorage('agendamea-custom-button-text-color', nextCustomBtnText);
    }

    const nextSeparateModes = Boolean(settings.separateLightDarkThemes);
    patch.separateLightDarkThemes = nextSeparateModes;
    if (!dirtyFields.has('separateLightDarkThemes')) {
      safeSetLocalStorage('agendamea-separate-light-dark-themes', String(nextSeparateModes));
    }

    const fallbackBootProfile = buildDefaultModeProfile({
      themeId: normalizeThemeId(settings.themeId ?? 'gradient'),
      windowBackdrop:
        settings.windowBackdrop !== undefined
          ? sanitizeWindowBackdrop(settings.windowBackdrop)
          : 'acrylic',
      customThemeColor: nextCustomThemeColor,
      themeGradient: nextThemeGradient,
      buttonTextColorMode: cleanBtnMode,
      customButtonTextColor: nextCustomBtnText,
    });
    const nextLightProfile = sanitizeModeThemeProfile(
      settings.lightThemeProfile,
      fallbackBootProfile,
    );
    const nextDarkProfile = sanitizeModeThemeProfile(
      settings.darkThemeProfile,
      fallbackBootProfile,
    );
    patch.lightThemeProfile = nextLightProfile;
    patch.darkThemeProfile = nextDarkProfile;
    if (!dirtyFields.has('lightThemeProfile')) {
      safeSetLocalStorage('agendamea-light-theme-profile', JSON.stringify(nextLightProfile));
    }
    if (!dirtyFields.has('darkThemeProfile')) {
      safeSetLocalStorage('agendamea-dark-theme-profile', JSON.stringify(nextDarkProfile));
    }

    const nextUiFontFamily = sanitizeUiFontFamily(settings.uiFontFamily);
    patch.uiFontFamily = nextUiFontFamily;
    if (!dirtyFields.has('uiFontFamily')) {
      safeSetLocalStorage('agendamea-ui-font-family', nextUiFontFamily);
    }

    const nextUiFontSize = clampUiFontSize(settings.uiFontSize ?? 14);
    patch.uiFontSize = nextUiFontSize;
    if (!dirtyFields.has('uiFontSize')) {
      safeSetLocalStorage('agendamea-ui-font-size', String(nextUiFontSize));
    }

    const nextTranslucentSidebar = settings.translucentSidebar !== false;
    patch.translucentSidebar = nextTranslucentSidebar;
    if (!dirtyFields.has('translucentSidebar')) {
      safeSetLocalStorage('agendamea-translucent-sidebar', String(nextTranslucentSidebar));
    }

    const nextUsePointerCursors = settings.usePointerCursors !== false;
    patch.usePointerCursors = nextUsePointerCursors;
    if (!dirtyFields.has('usePointerCursors')) {
      safeSetLocalStorage('agendamea-use-pointer-cursors', String(nextUsePointerCursors));
    }

    const nextSpellcheck = settings.spellcheckEnabled !== false;
    patch.spellcheckEnabled = nextSpellcheck;
    if (!dirtyFields.has('spellcheckEnabled')) {
      safeSetLocalStorage('agendamea-spellcheck-enabled', String(nextSpellcheck));
    }

    const nextTitleLines = sanitizeTaskTitleLines(settings.taskTitleLines ?? 0);
    patch.taskTitleLines = nextTitleLines;
    if (!dirtyFields.has('taskTitleLines')) {
      safeSetLocalStorage('agendamea-task-title-lines', String(nextTitleLines));
    }

    const nextNoteLines = sanitizeTaskNoteLines(settings.taskNoteLines ?? 1);
    patch.taskNoteLines = nextNoteLines;
    if (!dirtyFields.has('taskNoteLines')) {
      safeSetLocalStorage('agendamea-task-note-lines', String(nextNoteLines));
    }

    const nextAppIconMode: AppIconMode =
      settings.appIconMode && isValidAppIconMode(settings.appIconMode)
        ? settings.appIconMode
        : 'match-theme';
    patch.appIconMode = nextAppIconMode;
    if (!dirtyFields.has('appIconMode')) {
      safeSetLocalStorage('agendamea-app-icon-mode', nextAppIconMode);
    }

    const nextAppIconPresetId: ColorThemePresetId =
      settings.appIconPresetId && isValidColorPresetId(settings.appIconPresetId)
        ? settings.appIconPresetId
        : 'black';
    patch.appIconPresetId = nextAppIconPresetId;
    if (!dirtyFields.has('appIconPresetId')) {
      safeSetLocalStorage('agendamea-app-icon-preset', nextAppIconPresetId);
    }

    const nextCustomIconColor =
      (settings.customIconColor ? normalizeHexColor(settings.customIconColor) : null) ?? '#ad4040';
    patch.customIconColor = nextCustomIconColor;
    if (!dirtyFields.has('customIconColor')) {
      safeSetLocalStorage('agendamea-custom-icon-color', nextCustomIconColor);
    }

    const nextIconGradient = sanitizeGradientSpec(settings.appIconGradient);
    patch.appIconGradient = nextIconGradient;
    if (!dirtyFields.has('appIconGradient')) {
      safeSetLocalStorage('agendamea-app-icon-gradient', JSON.stringify(nextIconGradient));
    }

    // Always sync authoritative accessibility values from DB (even when reset to 100 / false)
    patch.zoomPercent = clampZoomPercent(settings.zoomPercent ?? 100);
    patch.highContrast = Boolean(settings.highContrast);
    patch.reducedMotion = Boolean(settings.reducedMotion);
    patch.strongFocusRing = Boolean(settings.strongFocusRing);
    if (
      settings.closeBehavior === 'ask' ||
      settings.closeBehavior === 'tray' ||
      settings.closeBehavior === 'quit'
    ) {
      patch.closeBehavior = settings.closeBehavior;
    }
    if (typeof settings.launchAtStartup === 'boolean') {
      patch.launchAtStartup = settings.launchAtStartup;
    }
    if (typeof settings.launchMinimizedToTray === 'boolean') {
      patch.launchMinimizedToTray = settings.launchMinimizedToTray;
    }
    const nextListDensity: ListDensity =
      settings.listDensity === 'compact' || settings.listDensity === 'spacious'
        ? settings.listDensity
        : 'comfortable';
    patch.listDensity = nextListDensity;
    if (!dirtyFields.has('listDensity')) {
      safeSetLocalStorage('agendamea-list-density', nextListDensity);
    }
    if (typeof settings.showMenuCounts === 'boolean') {
      patch.showMenuCounts = settings.showMenuCounts;
    }
    const nextSearchBarMode = sanitizeSearchBarMode(settings.searchBarMode);
    patch.searchBarMode = nextSearchBarMode;
    if (!dirtyFields.has('searchBarMode')) {
      safeSetLocalStorage('agendamea-search-bar-mode', nextSearchBarMode);
    }
    const nextNavLayoutMode = sanitizeNavLayoutMode(settings.navLayoutMode);
    patch.navLayoutMode = nextNavLayoutMode;
    if (!dirtyFields.has('navLayoutMode')) {
      safeSetLocalStorage('agendamea-nav-layout-mode', nextNavLayoutMode);
    }
    const nextHiddenSidebarItems = sanitizeHiddenSidebarItems(settings.hiddenSidebarItems);
    patch.hiddenSidebarItems = nextHiddenSidebarItems;
    if (!dirtyFields.has('hiddenSidebarItems')) {
      safeSetLocalStorage('agendamea-hidden-sidebar-items', JSON.stringify(nextHiddenSidebarItems));
    }
    if (settings.weekStartsOn) patch.weekStartsOn = settings.weekStartsOn;
    if (settings.timeFormat) patch.timeFormat = settings.timeFormat;
    if (settings.defaultStartupView) patch.defaultStartupView = settings.defaultStartupView;
    if (
      settings.defaultLayoutMode === 'list' ||
      settings.defaultLayoutMode === 'kanban' ||
      settings.defaultLayoutMode === 'calendar'
    ) {
      patch.defaultLayoutMode = settings.defaultLayoutMode;
    }
    if (settings.defaultPriority) patch.defaultPriority = settings.defaultPriority;
    const nextPriorityColors = settings.priorityColors
      ? sanitizePriorityColors(settings.priorityColors)
      : { ...DEFAULT_PRIORITY_COLORS };
    patch.priorityColors = nextPriorityColors;
    if (!dirtyFields.has('priorityColors')) {
      safeSetLocalStorage('agendamea-priority-colors', JSON.stringify(nextPriorityColors));
    }
    if (settings.completedTaskBehavior) {
      patch.completedTaskBehavior = settings.completedTaskBehavior;
    }
    if (typeof settings.confirmBeforeDelete === 'boolean') {
      patch.confirmBeforeDelete = settings.confirmBeforeDelete;
    }
    if (
      settings.trashAutoPurgeDays === 0 ||
      settings.trashAutoPurgeDays === 7 ||
      settings.trashAutoPurgeDays === 30 ||
      settings.trashAutoPurgeDays === 90
    ) {
      patch.trashAutoPurgeDays = settings.trashAutoPurgeDays;
    } else if (settings.onboardingCompleted) {
      patch.trashAutoPurgeDays = 0;
    }

    if (fromExternalSse && settings.language && isValidLanguageCode(settings.language)) {
      const currentActive = base.getState().language;
      patch.pendingLanguage = settings.language !== currentActive ? settings.language : null;
      safeSetLocalStorage('agendamea-language', settings.language);
      safeSetLocalStorage('agendamea-language-customized', 'true');
    } else if (!langDirty && settings.language && isValidLanguageCode(settings.language)) {
      let hasCustomLang = false;
      try {
        hasCustomLang = localStorage.getItem('agendamea-language-customized') === 'true';
      } catch {
        // Ignore
      }
      let nativeLocale: {
        installerLocale: string | null;
        osLocale: string;
        preferred: string;
      } | null = null;
      try {
        nativeLocale = (await getBridge()?.getInitialLocale?.()) ?? null;
      } catch {
        // Ignore
      }
      if (nativeLocale?.installerLocale) {
        const setupLang = resolveSystemLanguage([nativeLocale.installerLocale], 'en');
        patch.language = setupLang;
        patch.pendingLanguage = null;
        safeSetLocalStorage('agendamea-language', setupLang);
        safeSetLocalStorage('agendamea-language-customized', 'true');
        if (settings.language !== setupLang) {
          void persistSettings({ language: setupLang }).catch(() => {
            /* ignore initial locale persist error */
          });
        }
      } else if (!hasCustomLang) {
        let resolvedInitial: LanguageCode = initialLangCode;
        if (nativeLocale?.osLocale) {
          resolvedInitial = resolveSystemLanguage([nativeLocale.osLocale], 'en');
        }
        if (
          !settings.onboardingCompleted &&
          settings.language !== resolvedInitial &&
          isValidLanguageCode(resolvedInitial)
        ) {
          patch.language = resolvedInitial;
          safeSetLocalStorage('agendamea-language', resolvedInitial);
          safeSetLocalStorage('agendamea-language-customized', 'true');
          void persistSettings({ language: resolvedInitial }).catch(() => {
            /* ignore initial locale persist error */
          });
        } else {
          patch.language = settings.language;
        }
      } else {
        patch.language = settings.language;
      }
    }

    if (fromExternalSse || !sidebarDirty) {
      if (fromExternalSse) sidebarDirty = false;
      const dbCollapsed = Boolean(settings.sidebarCollapsed);
      patch.sidebarCollapsed = dbCollapsed;
      safeSetLocalStorage('agendamea-sidebar-collapsed', String(dbCollapsed));
    }

    if (fromExternalSse) {
      themeDirty = false;
      const dbNormId = normalizeThemeId(settings.themeId);
      const dbBackdrop: WindowBackdropKind =
        settings.windowBackdrop !== undefined
          ? sanitizeWindowBackdrop(settings.windowBackdrop)
          : dbNormId === 'backdrop-acrylic'
            ? 'acrylic'
            : dbNormId === 'backdrop-mica'
              ? 'mica'
              : 'none';
      patch.themeMode = settings.themeMode;
      patch.themeId =
        dbNormId === 'backdrop-acrylic' || dbNormId === 'backdrop-mica'
          ? 'palette-black'
          : dbNormId;
      patch.windowBackdrop = dbBackdrop;
    } else if (!themeDirty) {
      const storedTheme = readInitialTheme();
      const dbNormId = normalizeThemeId(settings.themeId);
      const dbBackdrop: WindowBackdropKind =
        settings.windowBackdrop !== undefined
          ? sanitizeWindowBackdrop(settings.windowBackdrop)
          : dbNormId === 'backdrop-acrylic'
            ? 'acrylic'
            : dbNormId === 'backdrop-mica'
              ? 'mica'
              : 'none';
      const dbThemeId: ThemeId =
        dbNormId === 'backdrop-acrylic' || dbNormId === 'backdrop-mica'
          ? 'palette-black'
          : dbNormId;
      const differsFromDb =
        storedTheme.mode !== settings.themeMode ||
        storedTheme.themeId !== dbThemeId ||
        storedTheme.windowBackdrop !== dbBackdrop;
      if (
        !settings.themeCustomized &&
        !settings.onboardingCompleted &&
        storedTheme.hasStoredPreference &&
        differsFromDb
      ) {
        patch.themeMode = storedTheme.mode;
        patch.themeId = storedTheme.themeId;
        patch.windowBackdrop = storedTheme.windowBackdrop;
        void persistSettings({
          themeMode: storedTheme.mode,
          themeId: storedTheme.themeId,
          windowBackdrop: storedTheme.windowBackdrop,
          themeCustomized: true,
        }).catch(() => {
          /* ignore initial theme sync error */
        });
      } else {
        patch.themeMode = settings.themeMode;
        patch.themeId = dbThemeId;
        patch.windowBackdrop = dbBackdrop;
      }
    }

    if (reqSeq !== syncSeq) return;
    if (!fromExternalSse && dirtyFields.size > 0) {
      for (const k of dirtyFields) {
        delete patch[k];
      }
    }
    patch.hydrated = true;
    base.patchState(patch);
  };

  const applyRestored = (settings: AppSettings): void => {
    syncSeq += 1;
    disposeTimers();
    dirtyFields.clear();
    themeDirty = false;
    sidebarDirty = false;
    langDirty = false;
    const nextCollapsed = Boolean(settings.sidebarCollapsed);
    safeSetLocalStorage('agendamea-sidebar-collapsed', String(nextCollapsed));
    const nextCloseBehavior: CloseBehavior =
      settings.closeBehavior === 'tray' || settings.closeBehavior === 'quit'
        ? settings.closeBehavior
        : 'ask';
    const nextLaunchAtStartup = Boolean(settings.launchAtStartup);
    const nextLaunchMinimized = Boolean(settings.launchMinimizedToTray);
    const nextLang =
      settings.language && isValidLanguageCode(settings.language) ? settings.language : 'en';
    safeSetLocalStorage('agendamea-language', nextLang);

    const restoredNormId = normalizeThemeId(settings.themeId ?? 'gradient');
    const restoredBackdrop: WindowBackdropKind =
      settings.windowBackdrop !== undefined
        ? sanitizeWindowBackdrop(settings.windowBackdrop)
        : restoredNormId === 'backdrop-acrylic'
          ? 'acrylic'
          : restoredNormId === 'backdrop-mica'
            ? 'mica'
            : !settings.themeId
              ? 'acrylic'
              : 'none';
    const restoredCustomThemeColor =
      normalizeHexColor(settings.customThemeColor ?? '') ?? '#1d4ed8';
    const restoredThemeGradient = sanitizeGradientSpec(settings.themeGradient);
    const restoredButtonTextColorMode = sanitizeButtonTextColorMode(settings.buttonTextColorMode);
    const restoredCustomButtonTextColor =
      normalizeHexColor(settings.customButtonTextColor ?? '') ?? '#000000';
    const restoredAppIconMode: AppIconMode =
      settings.appIconMode && isValidAppIconMode(settings.appIconMode)
        ? settings.appIconMode
        : 'match-theme';
    const restoredAppIconPresetId: ColorThemePresetId =
      settings.appIconPresetId && isValidColorPresetId(settings.appIconPresetId)
        ? settings.appIconPresetId
        : 'black';
    const restoredCustomIconColor = normalizeHexColor(settings.customIconColor ?? '') ?? '#ad4040';
    const restoredAppIconGradient = sanitizeGradientSpec(settings.appIconGradient);
    const restoredListDensity: ListDensity = settings.listDensity ?? 'comfortable';
    const restoredPriorityColors = sanitizePriorityColors(settings.priorityColors);
    const restoredThemeMode: ThemeMode = settings.themeMode ?? 'system';
    const restoredThemeId: ThemeId =
      restoredNormId === 'backdrop-acrylic' || restoredNormId === 'backdrop-mica'
        ? 'palette-black'
        : restoredNormId;
    const restoredZoom = clampZoomPercent(settings.zoomPercent ?? 100);
    const restoredHighContrast = Boolean(settings.highContrast);
    const restoredReducedMotion = Boolean(settings.reducedMotion);
    const restoredSeparateModes = Boolean(settings.separateLightDarkThemes);
    const restoredFallbackProfile = buildDefaultModeProfile({
      themeId: restoredThemeId,
      windowBackdrop: restoredBackdrop,
      customThemeColor: restoredCustomThemeColor,
      themeGradient: restoredThemeGradient,
      buttonTextColorMode: restoredButtonTextColorMode,
      customButtonTextColor: restoredCustomButtonTextColor,
    });
    const restoredLightProfile = sanitizeModeThemeProfile(
      settings.lightThemeProfile,
      restoredFallbackProfile,
    );
    const restoredDarkProfile = sanitizeModeThemeProfile(
      settings.darkThemeProfile,
      restoredFallbackProfile,
    );
    const restoredUiFontFamily = sanitizeUiFontFamily(settings.uiFontFamily);
    const restoredUiFontSize = clampUiFontSize(settings.uiFontSize ?? 14);
    const restoredTranslucentSidebar = settings.translucentSidebar !== false;
    const restoredUsePointerCursors = settings.usePointerCursors !== false;
    const restoredSpellcheck = settings.spellcheckEnabled !== false;
    const restoredTaskTitleLines = sanitizeTaskTitleLines(settings.taskTitleLines ?? 0);
    const restoredTaskNoteLines = sanitizeTaskNoteLines(settings.taskNoteLines ?? 1);
    const restoredSearchBarMode = sanitizeSearchBarMode(settings.searchBarMode);
    const restoredNavLayoutMode = sanitizeNavLayoutMode(settings.navLayoutMode);
    const restoredHiddenSidebarItems = sanitizeHiddenSidebarItems(settings.hiddenSidebarItems);
    safeSetLocalStorage('agendamea-theme-mode', restoredThemeMode);
    safeSetLocalStorage('agendamea-theme-id', restoredThemeId);
    safeSetLocalStorage('agendamea-zoom-percent', String(restoredZoom));
    safeSetLocalStorage('agendamea-high-contrast', String(restoredHighContrast));
    safeSetLocalStorage('agendamea-reduced-motion', String(restoredReducedMotion));
    safeSetLocalStorage('agendamea-window-backdrop', restoredBackdrop);
    safeSetLocalStorage('agendamea-custom-theme-color', restoredCustomThemeColor);
    safeSetLocalStorage('agendamea-theme-gradient', JSON.stringify(restoredThemeGradient));
    safeSetLocalStorage('agendamea-button-text-color-mode', restoredButtonTextColorMode);
    safeSetLocalStorage('agendamea-custom-button-text-color', restoredCustomButtonTextColor);
    safeSetLocalStorage('agendamea-separate-light-dark-themes', String(restoredSeparateModes));
    safeSetLocalStorage('agendamea-light-theme-profile', JSON.stringify(restoredLightProfile));
    safeSetLocalStorage('agendamea-dark-theme-profile', JSON.stringify(restoredDarkProfile));
    safeSetLocalStorage('agendamea-ui-font-family', restoredUiFontFamily);
    safeSetLocalStorage('agendamea-ui-font-size', String(restoredUiFontSize));
    safeSetLocalStorage('agendamea-translucent-sidebar', String(restoredTranslucentSidebar));
    safeSetLocalStorage('agendamea-use-pointer-cursors', String(restoredUsePointerCursors));
    safeSetLocalStorage('agendamea-spellcheck-enabled', String(restoredSpellcheck));
    safeSetLocalStorage('agendamea-task-title-lines', String(restoredTaskTitleLines));
    safeSetLocalStorage('agendamea-task-note-lines', String(restoredTaskNoteLines));
    safeSetLocalStorage('agendamea-app-icon-mode', restoredAppIconMode);
    safeSetLocalStorage('agendamea-app-icon-preset', restoredAppIconPresetId);
    safeSetLocalStorage('agendamea-custom-icon-color', restoredCustomIconColor);
    safeSetLocalStorage('agendamea-app-icon-gradient', JSON.stringify(restoredAppIconGradient));
    safeSetLocalStorage('agendamea-list-density', restoredListDensity);
    safeSetLocalStorage('agendamea-search-bar-mode', restoredSearchBarMode);
    safeSetLocalStorage('agendamea-nav-layout-mode', restoredNavLayoutMode);
    safeSetLocalStorage(
      'agendamea-hidden-sidebar-items',
      JSON.stringify(restoredHiddenSidebarItems),
    );
    safeSetLocalStorage('agendamea-strong-focus-ring', String(Boolean(settings.strongFocusRing)));
    safeSetLocalStorage('agendamea-priority-colors', JSON.stringify(restoredPriorityColors));

    base.patchState({
      hydrated: true,
      themeMode: restoredThemeMode,
      themeId: restoredThemeId,
      windowBackdrop: restoredBackdrop,
      customThemeColor: restoredCustomThemeColor,
      themeGradient: restoredThemeGradient,
      buttonTextColorMode: restoredButtonTextColorMode,
      customButtonTextColor: restoredCustomButtonTextColor,
      separateLightDarkThemes: restoredSeparateModes,
      lightThemeProfile: restoredLightProfile,
      darkThemeProfile: restoredDarkProfile,
      uiFontFamily: restoredUiFontFamily,
      uiFontSize: restoredUiFontSize,
      translucentSidebar: restoredTranslucentSidebar,
      usePointerCursors: restoredUsePointerCursors,
      spellcheckEnabled: restoredSpellcheck,
      taskTitleLines: restoredTaskTitleLines,
      taskNoteLines: restoredTaskNoteLines,
      appIconMode: restoredAppIconMode,
      appIconPresetId: restoredAppIconPresetId,
      customIconColor: restoredCustomIconColor,
      appIconGradient: restoredAppIconGradient,
      listDensity: restoredListDensity,
      showMenuCounts: settings.showMenuCounts ?? true,
      searchBarMode: restoredSearchBarMode,
      navLayoutMode: restoredNavLayoutMode,
      hiddenSidebarItems: restoredHiddenSidebarItems,
      zoomPercent: restoredZoom,
      highContrast: restoredHighContrast,
      reducedMotion: restoredReducedMotion,
      strongFocusRing: Boolean(settings.strongFocusRing),
      closeBehavior: nextCloseBehavior,
      launchAtStartup: nextLaunchAtStartup,
      launchMinimizedToTray: nextLaunchMinimized,
      weekStartsOn: settings.weekStartsOn ?? 'monday',
      timeFormat: settings.timeFormat ?? '24h',
      defaultStartupView: settings.defaultStartupView ?? 'all',
      defaultLayoutMode:
        settings.defaultLayoutMode === 'kanban' || settings.defaultLayoutMode === 'calendar'
          ? settings.defaultLayoutMode
          : 'list',
      defaultPriority: settings.defaultPriority ?? 'normal',
      priorityColors: restoredPriorityColors,
      completedTaskBehavior: settings.completedTaskBehavior ?? 'bottom',
      confirmBeforeDelete: Boolean(settings.confirmBeforeDelete),
      trashAutoPurgeDays: settings.trashAutoPurgeDays ?? 30,
      language: nextLang,
      pendingLanguage: null,
      sidebarCollapsed: nextCollapsed,
    });
    void getBridge()
      ?.setCloseBehavior?.(nextCloseBehavior)
      ?.catch(() => {
        /* ignore bridge IPC error */
      });
    void getBridge()
      ?.setLaunchAtStartup?.(nextLaunchAtStartup, nextLaunchMinimized)
      ?.catch(() => {
        /* ignore bridge IPC error */
      });
  };

  return {
    ...base,
    setThemeMode,
    setThemeId,
    setWindowBackdrop,
    setCustomThemeColor,
    setThemeGradient,
    setButtonTextColorMode,
    setCustomButtonTextColor,
    setSeparateLightDarkThemes,
    applySystemModeProfileIfSeparate,
    setUiFontFamily,
    setUiFontSize,
    setTranslucentSidebar,
    setUsePointerCursors,
    setSpellcheckEnabled,
    setTaskTitleLines,
    setTaskNoteLines,
    setAppIconMode,
    setAppIconPresetId,
    setCustomIconColor,
    setAppIconGradient,
    setListDensity,
    setShowMenuCounts,
    setSearchBarMode,
    setNavLayoutMode,
    setHiddenSidebarItems,
    toggleSidebarItemVisibility,
    resetAppearance,
    resetAppIcon,
    resetWorkspaceDefaults,
    resetLanguageRegion,
    setZoomPercent,
    setHighContrast,
    setReducedMotion,
    setStrongFocusRing,
    resetAccessibility,
    setCloseBehavior,
    setLaunchAtStartup,
    setLaunchMinimizedToTray,
    setWeekStartsOn,
    setTimeFormat,
    setDefaultStartupView,
    setDefaultLayoutMode,
    setDefaultPriority,
    setPriorityColor,
    resetPriorityColors,
    setCompletedTaskBehavior,
    setConfirmBeforeDelete,
    setTrashAutoPurgeDays,
    resetGeneral,
    setLanguage,
    saveLanguageForNextLaunch,
    toggleSidebarCollapsed,
    expandSidebarIfCollapsed,
    syncFromBootstrap,
    applyRestored,
    disposeTimers,
  };
}

export const preferencesStore = createPreferencesStore();

export function usePreferencesSelector<S>(
  selector: (state: PreferencesStoreState) => S,
  isEqual: EqualityFn<S> = shallowEqual,
): S {
  return useSelectorStore(preferencesStore, selector, isEqual);
}
