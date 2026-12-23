import { Check, Droplets, Layers, Monitor, Moon, Palette, Square, Sun } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type {
  EffectiveThemeMode,
  GradientSpec,
  ThemeId,
  ThemeMode,
  WindowBackdropKind,
} from '../../types';
import {
  DEFAULT_GRADIENT,
  getContrastingForeground,
  gradientToCss,
  pickGradientFgColor,
  THEME_COLOR_PRESETS,
} from '../../utils/themes';
import { ColorSpectrumPicker } from '../ColorSpectrumPicker';

interface WelcomeThemeStepProps {
  themeMode: ThemeMode;
  effectiveMode: EffectiveThemeMode;
  windowBackdrop?: WindowBackdropKind;
  highContrast?: boolean;
  themeId: ThemeId;
  themeGradient?: GradientSpec;
  customThemeColor: string;
  onChangeMode: (mode: ThemeMode) => void;
  onChangeWindowBackdrop?: (backdrop: WindowBackdropKind) => void;
  onChangeTheme: (id: ThemeId) => void;
  onChangeCustomThemeColor: (hex: string) => void;
}

const FEATURED_PRESET_IDS = [
  'black',
  'blue',
  'green',
  'turquoise',
  'navy',
  'purple',
  'pink',
  'red',
  'orange',
  'gold',
] as const;

export function WelcomeThemeStep({
  themeMode,
  effectiveMode,
  windowBackdrop = 'acrylic',
  highContrast = false,
  themeId,
  themeGradient = DEFAULT_GRADIENT,
  customThemeColor,
  onChangeMode,
  onChangeWindowBackdrop,
  onChangeTheme,
  onChangeCustomThemeColor,
}: WelcomeThemeStepProps) {
  const { t, getThemeDisplayName } = useI18n();

  const featuredPresets = THEME_COLOR_PRESETS.filter((p) =>
    (FEATURED_PRESET_IDS as readonly string[]).includes(p.id),
  );
  const gradientCss = gradientToCss(themeGradient);
  const gradientFg = pickGradientFgColor(themeGradient);

  return (
    <div
      className="flex flex-1 flex-col justify-between gap-2.5"
      data-testid="welcome-custom-theme-panel"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-[var(--app-text-muted)] shrink-0">
            {t.appearanceModeTitle}
          </span>
          <div className="inline-flex items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)] p-1">
            {(
              [
                { id: 'light', label: t.lightMode, Icon: Sun },
                { id: 'dark', label: t.darkMode, Icon: Moon },
                { id: 'system', label: t.systemMode, Icon: Monitor },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = themeMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`welcome-mode-${id}`}
                  aria-pressed={active}
                  onClick={() => onChangeMode(id)}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    active ? 'app-accent-bg' : 'text-[var(--app-text-muted)] ag-hover-crisp'
                  }`}
                  style={
                    active
                      ? { backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-fg)' }
                      : undefined
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {onChangeWindowBackdrop && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[var(--app-text-muted)] shrink-0">
              {t.appearanceWindowSurfaceTitle}
            </span>
            <div className="inline-flex items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)] p-1">
              {(
                [
                  { id: 'none', label: t.appearanceBackdropOpaqueLabel, Icon: Square },
                  { id: 'acrylic', label: t.appearanceBackdropAcrylicLabel, Icon: Droplets },
                  { id: 'mica', label: t.appearanceBackdropMicaLabel, Icon: Layers },
                ] as const
              ).map(({ id, label, Icon }) => {
                const disabled = highContrast && id !== 'none';
                const active = highContrast ? id === 'none' : windowBackdrop === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`welcome-backdrop-${id}`}
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() => onChangeWindowBackdrop(id)}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${
                      active ? 'app-accent-bg' : 'text-[var(--app-text-muted)] ag-hover-crisp'
                    }`}
                    style={
                      active
                        ? { backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-fg)' }
                        : undefined
                    }
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${id === 'none' ? 'fill-current' : ''}`}
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-[var(--app-text-muted)] shrink-0">
          {t.colorThemeTitle}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="welcome-gradient-theme-btn"
            title={t.appearanceGradientLabel}
            aria-label={t.appearanceGradientLabel}
            aria-pressed={themeId === 'gradient'}
            onClick={() => onChangeTheme('gradient')}
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border transition-colors ${
              themeId === 'gradient'
                ? 'border-[var(--app-text)] ring-2 ring-[var(--app-accent)] ring-offset-1 ring-offset-[var(--app-surface)]'
                : 'border-[var(--app-border-strong)] hover:border-[var(--app-text)]'
            }`}
            style={{ backgroundImage: gradientCss }}
          >
            {themeId === 'gradient' && (
              <Check className="h-3.5 w-3.5" style={{ color: gradientFg }} />
            )}
          </button>
          {featuredPresets.map((preset) => {
            const presetThemeId: ThemeId = `palette-${preset.id}`;
            const isMono = preset.id === 'black';
            const selected = themeId === presetThemeId || (isMono && themeId === 'palette-white');
            const swatchHex = isMono && effectiveMode === 'dark' ? '#18181b' : preset.hex;
            const label = isMono
              ? t.colorMonochrome
              : getThemeDisplayName(preset.id, preset.labelEn);
            return (
              <button
                key={preset.id}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={selected}
                onClick={() => onChangeTheme(presetThemeId)}
                className={`relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-colors ${
                  selected
                    ? 'border-[var(--app-text)] ring-2 ring-[var(--app-accent)] ring-offset-1 ring-offset-[var(--app-surface)]'
                    : 'border-[var(--app-border-strong)] hover:border-[var(--app-text)]'
                }`}
                style={isMono ? undefined : { backgroundColor: swatchHex }}
              >
                {isMono && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="absolute inset-0 h-full w-full"
                  >
                    <circle cx="8" cy="8" r="8" fill="#ffffff" />
                    <path d="M13.66 2.34A8 8 0 0 1 2.34 13.66Z" fill="#000000" />
                  </svg>
                )}
                {selected && (
                  <Check
                    className="relative z-10 h-3.5 w-3.5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]"
                    style={{ color: isMono ? '#ffffff' : getContrastingForeground(swatchHex) }}
                  />
                )}
              </button>
            );
          })}
          <button
            type="button"
            data-testid="welcome-custom-theme-btn"
            title={t.customThemeHexTitle}
            aria-label={t.customThemeHexTitle}
            aria-pressed={themeId === 'custom'}
            onClick={() => onChangeTheme('custom')}
            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border transition-colors ${
              themeId === 'custom'
                ? 'border-[var(--app-text)] ring-2 ring-[var(--app-accent)] ring-offset-1 ring-offset-[var(--app-surface)]'
                : 'border-dashed border-[var(--app-border-strong)] hover:border-[var(--app-text)]'
            }`}
            style={
              themeId === 'custom'
                ? {
                    backgroundColor: customThemeColor,
                    color: getContrastingForeground(customThemeColor),
                  }
                : undefined
            }
          >
            <Palette className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="border-t border-[var(--app-border)] pt-3">
        <ColorSpectrumPicker
          value={customThemeColor}
          onChange={onChangeCustomThemeColor}
          hexInputLabel={t.customThemeHexTitle}
          hexInputTestId="welcome-custom-theme-hex"
          paletteHeightClass="h-[78px]"
          previewNode={
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--app-border-strong)]"
              style={{
                backgroundColor: customThemeColor,
                color: getContrastingForeground(customThemeColor),
              }}
            >
              <Check className="h-4 w-4" />
            </span>
          }
        />
      </div>
    </div>
  );
}
