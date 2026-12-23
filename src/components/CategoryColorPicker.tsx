import { Palette } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { getContrastingForeground, isValidHexColor, normalizeHexColor } from '../utils/themes';
import { ColorSpectrumPicker } from './ColorSpectrumPicker';

interface CategoryColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  ariaLabel: string;
}

export function CategoryColorPicker({ value, onChange, ariaLabel }: CategoryColorPickerProps) {
  const { t } = useI18n();
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());
  const [isEditingHex, setIsEditingHex] = useState(false);

  useEffect(() => {
    if (!isEditingHex) {
      setHexDraft(value.toUpperCase());
    }
  }, [value, isEditingHex]);

  const safePickerValue = isValidHexColor(value) ? value : '#2563eb';

  const handleHexInputChange = (raw: string) => {
    const cleaned = raw.replace(/[^#0-9a-fA-F]/g, '').slice(0, 7);
    setHexDraft(cleaned.toUpperCase());
    const withoutHash = cleaned.startsWith('#') ? cleaned.slice(1) : cleaned;
    if (withoutHash.length === 6) {
      const normalized = normalizeHexColor(cleaned);
      if (normalized) {
        onChange(normalized);
      }
    }
  };

  const handleHexBlur = () => {
    setIsEditingHex(false);
    const normalized = normalizeHexColor(hexDraft);
    if (normalized) {
      onChange(normalized);
      setHexDraft(normalized.toUpperCase());
    } else {
      setHexDraft(safePickerValue.toUpperCase());
    }
  };

  const handleDirectSelect = (hex: string) => {
    const lower = hex.toLowerCase();
    onChange(lower);
    setHexDraft(lower.toUpperCase());
  };

  const paletteFg = getContrastingForeground(safePickerValue);

  return (
    <fieldset className="m-0 space-y-2.5 border-0 p-0" aria-label={ariaLabel}>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          data-testid="category-color-swatch"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-black/20 dark:border-white/25"
          style={{ backgroundColor: safePickerValue }}
        >
          <Palette className="h-3.5 w-3.5" style={{ color: paletteFg }} />
        </span>
        <input
          type="text"
          value={hexDraft}
          onFocus={() => setIsEditingHex(true)}
          onChange={(e) => handleHexInputChange(e.target.value)}
          onBlur={handleHexBlur}
          placeholder="#2563EB"
          maxLength={7}
          spellCheck={false}
          lang="en"
          dir="ltr"
          aria-label={t.customColorHexLabel}
          className="h-7 flex-1 min-w-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 font-mono-tabular text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--border-strong)] focus:outline-none"
        />
      </div>

      <div className="ag-menu-panel p-2.5" data-testid="category-color-spectrum-panel">
        <ColorSpectrumPicker
          value={safePickerValue}
          onChange={handleDirectSelect}
          hexInputLabel={t.customColorHexLabel}
          compact
          hideFooter
          paletteHeightClass="h-[92px]"
        />
      </div>
    </fieldset>
  );
}
