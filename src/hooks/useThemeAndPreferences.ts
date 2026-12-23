import { useEffect, useMemo, useRef } from 'react';
import { getLanguageMeta } from '../i18n/languages';
import { useResolvedLocaleBundle } from '../i18n/localeLoader';
import {
  preferencesStore,
  readInitialTheme,
  usePreferencesSelector,
} from '../store/preferencesStore';
import { safeSetLocalStorage } from '../utils/storage';
import {
  applyAccessibilityToDocument,
  applyAppIconToDocument,
  applyPriorityColorsToDocument,
  applyThemeToDocument,
  applyUiStylePreferencesToDocument,
  resolveAppIcon,
  resolveTheme,
  setDocumentBackdropApplied,
} from '../utils/themes';

export { readInitialTheme };

/**
 * Narrow App-shell preferences bridge backed directly by preferencesStore.
 * Applies the 20-color + 24-gradient + Windows 11 Acrylic/Mica + live SVG App Icon
 * + WCAG contrast tokens imperatively to document.documentElement and Tauri native
 * bridge with ZERO unnecessary App.tsx re-renders.
 */
export function useThemeAndPreferences() {
  const language = usePreferencesSelector((s) => s.language, Object.is);
  const pendingLanguage = usePreferencesSelector((s) => s.pendingLanguage, Object.is);
  const sidebarCollapsed = usePreferencesSelector((s) => s.sidebarCollapsed, Object.is);

  const langMeta = useMemo(() => getLanguageMeta(language), [language]);
  const { dict: t } = useResolvedLocaleBundle(language);
  const langRef = useRef(language);
  langRef.current = language;
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    let iconApplyTimer: number | null = null;
    let nativeBgSyncTimer: number | null = null;
    let prevThemeKey = '';
    let prevNativeStructuralKey = '';
    let prevNativeThemeKey = '';
    let backdropReqSeq = 0;
    let prevIconKey = '';
    let prevDesktopIconKey = '';
    let prevPriorityColorsKey = '';
    let prevA11yKey = '';
    let prevUiStyleKey = '';
    let prevCloseBehavior = '';
    let systemMql: MediaQueryList | null = null;

    const applyIconAndTheme = (forceFlush = false) => {
      const s = preferencesStore.getState();
      const isColorDragging =
        !forceFlush &&
        typeof document !== 'undefined' &&
        document.documentElement.dataset.colorDragging === 'true';
      const appIconConfig = {
        mode: s.appIconMode,
        presetId: s.appIconPresetId,
        customHex: s.customIconColor,
        gradient: s.appIconGradient,
      };
      const themeGradKey = JSON.stringify(s.themeGradient);
      const iconGradKey = JSON.stringify(s.appIconGradient);

      const themeKey = `${s.themeId}|${s.themeMode}|bd:${s.windowBackdrop}|${s.customThemeColor}|${themeGradKey}|btc:${s.buttonTextColorMode}:${s.customButtonTextColor}|hc:${s.highContrast ? '1' : '0'}|${
        s.themeId === 'match-icon'
          ? `${s.appIconMode}|${s.appIconPresetId}|${s.customIconColor}|${iconGradKey}`
          : ''
      }`;

      const effectiveBackdropInput = s.highContrast ? 'none' : s.windowBackdrop;
      const resolvedTheme = resolveTheme({
        themeId: s.themeId,
        themeMode: s.themeMode,
        windowBackdrop: effectiveBackdropInput,
        customThemeColor: s.customThemeColor,
        themeGradient: s.themeGradient,
        buttonTextColorMode: s.buttonTextColorMode,
        customButtonTextColor: s.customButtonTextColor,
        appIcon: appIconConfig,
      });

      const requestedBackdrop = s.highContrast ? 'none' : (resolvedTheme.backdrop ?? 'none');

      if (forceFlush || themeKey !== prevThemeKey) {
        prevThemeKey = themeKey;
        applyThemeToDocument(resolvedTheme, s.themeMode, {
          persistBackdrop: !s.highContrast,
          skipStorage: isColorDragging,
        });
        if (requestedBackdrop === 'none') {
          backdropReqSeq += 1;
          document.documentElement.dataset.themeBackdropActive = 'false';
          if (!isColorDragging) {
            safeSetLocalStorage('agendamea-theme-backdrop-active', 'false');
          }
          setDocumentBackdropApplied(false);
        }
      }

      // Sync native DWM backdrop & window theme strictly when window-level properties change.
      // In Glass/Mica mode, custom accent color drags do NOT touch Win32/DWM/SSD at all (0 IPC calls).
      // In Opaque mode, bg-only color drags are debounced so dragging stays silky 60fps.
      const nativeStructuralKey = `${s.hydrated ? '1' : '0'}|${s.themeMode}|${s.windowBackdrop}|${resolvedTheme.mode}|${s.highContrast ? '1' : '0'}`;
      const nativeBgPart = effectiveBackdropInput === 'none' ? resolvedTheme.bg : 'glass';
      const nativeThemeKey = `${nativeStructuralKey}|${nativeBgPart}`;

      const sendNativeWindowTheme = () => {
        const reqId = ++backdropReqSeq;
        const bridgeCall = window.agendameaWindow?.setWindowThemeMode?.(
          s.themeMode,
          resolvedTheme.bg,
          s.windowBackdrop,
          resolvedTheme.mode === 'dark',
          s.highContrast,
        );
        if (bridgeCall) {
          void bridgeCall
            .then((res) => {
              if (reqId !== backdropReqSeq) return;
              const applied = Boolean(res?.backdropApplied) && requestedBackdrop !== 'none';
              document.documentElement.dataset.themeBackdropActive = applied ? 'true' : 'false';
              safeSetLocalStorage('agendamea-theme-backdrop-active', applied ? 'true' : 'false');
              setDocumentBackdropApplied(applied);
            })
            .catch(() => {
              if (reqId !== backdropReqSeq) return;
              document.documentElement.dataset.themeBackdropActive = 'false';
              safeSetLocalStorage('agendamea-theme-backdrop-active', 'false');
              setDocumentBackdropApplied(false);
            });
        } else {
          document.documentElement.dataset.themeBackdropActive = 'false';
          safeSetLocalStorage('agendamea-theme-backdrop-active', 'false');
          setDocumentBackdropApplied(null);
        }
      };

      const structuralChanged = nativeStructuralKey !== prevNativeStructuralKey;
      if (forceFlush || nativeThemeKey !== prevNativeThemeKey) {
        if (nativeBgSyncTimer !== null) {
          window.clearTimeout(nativeBgSyncTimer);
          nativeBgSyncTimer = null;
        }
        if (structuralChanged || (forceFlush && nativeThemeKey !== prevNativeThemeKey)) {
          prevNativeStructuralKey = nativeStructuralKey;
          prevNativeThemeKey = nativeThemeKey;
          sendNativeWindowTheme();
        } else if (!isColorDragging) {
          prevNativeStructuralKey = nativeStructuralKey;
          prevNativeThemeKey = nativeThemeKey;
          nativeBgSyncTimer = window.setTimeout(() => {
            nativeBgSyncTimer = null;
            sendNativeWindowTheme();
          }, 160);
        }
      }

      const priorityColorsKey = `${s.priorityColors.high}|${s.priorityColors.normal}|${s.priorityColors.low}|${resolvedTheme.mode}|${resolvedTheme.backdrop ?? 'none'}|${resolvedTheme.bg}|${resolvedTheme.surface}`;
      if (forceFlush || priorityColorsKey !== prevPriorityColorsKey) {
        prevPriorityColorsKey = priorityColorsKey;
        applyPriorityColorsToDocument(s.priorityColors, resolvedTheme, {
          skipStorage: isColorDragging,
        });
      }

      const iconKey = `${s.appIconMode}|${s.appIconPresetId}|${s.customIconColor}|${iconGradKey}|${themeKey}`;
      let resolvedIconForDesktop: ReturnType<typeof resolveAppIcon> | null = null;
      if (forceFlush || iconKey !== prevIconKey) {
        prevIconKey = iconKey;
        const resolvedIcon = resolveAppIcon(appIconConfig, resolvedTheme);
        resolvedIconForDesktop = resolvedIcon;
        applyAppIconToDocument(resolvedIcon, { skipFavicon: isColorDragging });
        if (!isColorDragging) {
          safeSetLocalStorage('agendamea-app-icon-tokens', JSON.stringify(resolvedIcon));
        }
      }

      if (s.hydrated && !isColorDragging && (forceFlush || iconKey !== prevDesktopIconKey)) {
        prevDesktopIconKey = iconKey;
        const resolvedIcon = resolvedIconForDesktop ?? resolveAppIcon(appIconConfig, resolvedTheme);
        if (iconApplyTimer !== null) {
          window.clearTimeout(iconApplyTimer);
        }
        iconApplyTimer = window.setTimeout(() => {
          iconApplyTimer = null;
          void window.agendameaWindow
            ?.applyAppIcon?.({
              bg: resolvedIcon.bg,
              fg: resolvedIcon.fg,
              border: resolvedIcon.border,
              gradient: resolvedIcon.gradient ?? null,
            })
            ?.catch(() => {
              /* ignore desktop IPC error */
            });
        }, 250);
      }

      const a11yKey = `${s.zoomPercent}|${s.highContrast}|${s.reducedMotion}|${s.listDensity}|${s.strongFocusRing}`;
      if (a11yKey !== prevA11yKey) {
        prevA11yKey = a11yKey;
        applyAccessibilityToDocument({
          zoomPercent: s.zoomPercent,
          highContrast: s.highContrast,
          reducedMotion: s.reducedMotion,
          listDensity: s.listDensity,
          strongFocusRing: s.strongFocusRing,
        });
      }

      const uiStyleKey = `${s.uiFontFamily}|${s.uiFontSize}|${s.translucentSidebar ? '1' : '0'}|${s.usePointerCursors ? '1' : '0'}`;
      if (uiStyleKey !== prevUiStyleKey) {
        prevUiStyleKey = uiStyleKey;
        applyUiStylePreferencesToDocument({
          uiFontFamily: s.uiFontFamily,
          uiFontSize: s.uiFontSize,
          translucentSidebar: s.translucentSidebar,
          usePointerCursors: s.usePointerCursors,
        });
      }

      if (s.hydrated && s.closeBehavior !== prevCloseBehavior) {
        prevCloseBehavior = s.closeBehavior;
        void window.agendameaWindow?.setCloseBehavior?.(s.closeBehavior)?.catch(() => {
          /* ignore desktop IPC error */
        });
      }
    };

    const onSystemColorSchemeChange = () => {
      if (preferencesStore.getState().themeMode === 'system') {
        preferencesStore.applySystemModeProfileIfSeparate();
        applyIconAndTheme(true);
      }
    };

    const onColorDragEnd = () => {
      applyIconAndTheme(true);
    };

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      systemMql = window.matchMedia('(prefers-color-scheme: dark)');
      systemMql.addEventListener?.('change', onSystemColorSchemeChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('ag-color-drag-end', onColorDragEnd);
    }

    applyIconAndTheme(false);
    const unsubscribe = preferencesStore.subscribe(() => {
      applyIconAndTheme(false);
    });

    return () => {
      unsubscribe();
      systemMql?.removeEventListener?.('change', onSystemColorSchemeChange);
      if (typeof window !== 'undefined') {
        window.removeEventListener('ag-color-drag-end', onColorDragEnd);
      }
      if (iconApplyTimer !== null) {
        window.clearTimeout(iconApplyTimer);
        iconApplyTimer = null;
      }
      if (nativeBgSyncTimer !== null) {
        window.clearTimeout(nativeBgSyncTimer);
        nativeBgSyncTimer = null;
      }
      preferencesStore.disposeTimers();
    };
  }, []);

  useEffect(() => {
    void window.agendameaWindow
      ?.updateTrayLabels?.({
        openLabel: t.trayOpenApp,
        newTaskLabel: t.addFirstTaskButton,
        todayLabel: t.today,
        importantLabel: t.important,
        quitLabel: t.closeActionQuitTitle,
        upcomingTitle: t.notificationTaskUpcomingTitle,
        dueTitle: t.notificationTaskDueTitle,
        digestTitle: t.notifDailyDigestLabel,
        overdueSuffix: t.overdueSuffix,
      })
      ?.catch(() => {
        /* ignore desktop IPC error */
      });
  }, [
    t.trayOpenApp,
    t.addFirstTaskButton,
    t.today,
    t.important,
    t.closeActionQuitTitle,
    t.notificationTaskUpcomingTitle,
    t.notificationTaskDueTitle,
    t.notifDailyDigestLabel,
    t.overdueSuffix,
  ]);

  return {
    language,
    pendingLanguage,
    sidebarCollapsed,
    langMeta,
    t,
    langRef,
    tRef,
  };
}
