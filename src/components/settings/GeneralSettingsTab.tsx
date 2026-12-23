import {
  AlignLeft,
  Check,
  Eye,
  EyeOff,
  Flag,
  LayoutList,
  Palette,
  PanelLeft,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';
import { useI18n } from '../../i18n/I18nContext';
import type {
  CompletedTaskBehavior,
  DefaultStartupView,
  LayoutMode,
  ListDensity,
  NavLayoutMode,
  Priority,
  PriorityColors,
  SearchBarMode,
  SidebarHideableItem,
  TaskNoteLinesOption,
  TaskTitleLinesOption,
} from '../../types';
import {
  DEFAULT_PRIORITY_COLORS,
  getContrastingForeground,
  normalizeHexColor,
  PRIORITY_COLOR_SWATCHES,
} from '../../utils/themes';
import { ColorDot } from '../ColorDot';
import { ColorSpectrumPicker } from '../ColorSpectrumPicker';
import { SelectField } from '../SelectField';
import { ToggleSwitch } from '../ToggleSwitch';
import { SettingsTabHeader } from './SettingsTabHeader';

interface GeneralSettingsTabProps {
  listDensity: ListDensity;
  showMenuCounts: boolean;
  searchBarMode?: SearchBarMode;
  navLayoutMode?: NavLayoutMode;
  hiddenSidebarItems?: SidebarHideableItem[];
  defaultStartupView: DefaultStartupView;
  defaultLayoutMode: LayoutMode;
  defaultPriority: Priority;
  priorityColors?: PriorityColors;
  completedTaskBehavior: CompletedTaskBehavior;
  taskTitleLines?: TaskTitleLinesOption;
  taskNoteLines?: TaskNoteLinesOption;
  spellcheckEnabled?: boolean;
  onChangeListDensity: (density: ListDensity) => void;
  onToggleShowMenuCounts: (enabled: boolean) => void;
  onChangeSearchBarMode?: (mode: SearchBarMode) => void;
  onChangeNavLayoutMode?: (mode: NavLayoutMode) => void;
  onToggleSidebarItemVisibility?: (item: SidebarHideableItem) => void;
  onChangeDefaultStartupView: (view: DefaultStartupView) => void;
  onChangeDefaultLayoutMode: (mode: LayoutMode) => void;
  onChangeDefaultPriority: (prio: Priority) => void;
  onChangePriorityColor?: (priority: Priority, hex: string) => void;
  onResetPriorityColors?: () => void;
  onChangeCompletedTaskBehavior: (behavior: CompletedTaskBehavior) => void;
  onChangeTaskTitleLines?: (lines: TaskTitleLinesOption) => void;
  onChangeTaskNoteLines?: (lines: TaskNoteLinesOption) => void;
  onToggleSpellcheckEnabled?: (enabled: boolean) => void;
  onResetWorkspace: () => void;
}

const PRIORITY_LEVEL_ORDER: readonly Priority[] = ['high', 'normal', 'low'] as const;

export const GeneralSettingsTab = React.memo(function GeneralSettingsTab({
  listDensity,
  showMenuCounts,
  searchBarMode = 'sidebar',
  navLayoutMode = 'sidebar',
  hiddenSidebarItems = [],
  defaultStartupView,
  defaultLayoutMode,
  defaultPriority,
  priorityColors = DEFAULT_PRIORITY_COLORS,
  completedTaskBehavior,
  taskTitleLines = 0,
  taskNoteLines = 1,
  spellcheckEnabled = true,
  onChangeListDensity,
  onToggleShowMenuCounts,
  onChangeSearchBarMode,
  onChangeNavLayoutMode,
  onToggleSidebarItemVisibility,
  onChangeDefaultStartupView,
  onChangeDefaultLayoutMode,
  onChangeDefaultPriority,
  onChangePriorityColor,
  onResetPriorityColors,
  onChangeCompletedTaskBehavior,
  onChangeTaskTitleLines,
  onChangeTaskNoteLines,
  onToggleSpellcheckEnabled,
  onResetWorkspace,
}: GeneralSettingsTabProps) {
  const { t, getCategoryColorDisplayName } = useI18n();
  const [activeSpectrum, setActiveSpectrum] = useState<Priority | null>(null);
  const spectrumPresence = useAnimatedPresence<Priority>(activeSpectrum, 240);
  const displayedSpectrum = spectrumPresence.retainedValue;
  const [hexDrafts, setHexDrafts] = useState<Record<Priority, string>>({
    high: priorityColors.high.toUpperCase(),
    normal: priorityColors.normal.toUpperCase(),
    low: priorityColors.low.toUpperCase(),
  });
  const [editingHex, setEditingHex] = useState<Priority | null>(null);

  useEffect(() => {
    setHexDrafts((prev) => {
      const nextHigh = editingHex === 'high' ? prev.high : priorityColors.high.toUpperCase();
      const nextNormal =
        editingHex === 'normal' ? prev.normal : priorityColors.normal.toUpperCase();
      const nextLow = editingHex === 'low' ? prev.low : priorityColors.low.toUpperCase();
      if (prev.high === nextHigh && prev.normal === nextNormal && prev.low === nextLow) {
        return prev;
      }
      return { high: nextHigh, normal: nextNormal, low: nextLow };
    });
  }, [priorityColors.high, priorityColors.normal, priorityColors.low, editingHex]);

  const priorityLabels: Record<Priority, string> = {
    high: t.priorityHigh,
    normal: t.priorityNormal,
    low: t.priorityLow,
  };

  const isCustomized =
    priorityColors.high.toLowerCase() !== DEFAULT_PRIORITY_COLORS.high ||
    priorityColors.normal.toLowerCase() !== DEFAULT_PRIORITY_COLORS.normal ||
    priorityColors.low.toLowerCase() !== DEFAULT_PRIORITY_COLORS.low;

  const handleHexChange = (level: Priority, raw: string) => {
    const cleaned = raw.replace(/[^#0-9a-fA-F]/g, '').slice(0, 7);
    setHexDrafts((prev) => ({ ...prev, [level]: cleaned.toUpperCase() }));
    const withoutHash = cleaned.startsWith('#') ? cleaned.slice(1) : cleaned;
    if (withoutHash.length === 6) {
      const normalized = normalizeHexColor(cleaned);
      if (normalized) {
        onChangePriorityColor?.(level, normalized);
      }
    }
  };

  const handleHexBlur = (level: Priority) => {
    setEditingHex(null);
    const normalized = normalizeHexColor(hexDrafts[level]);
    if (normalized) {
      onChangePriorityColor?.(level, normalized);
      setHexDrafts((prev) => ({ ...prev, [level]: normalized.toUpperCase() }));
    } else {
      setHexDrafts((prev) => ({ ...prev, [level]: priorityColors[level].toUpperCase() }));
    }
  };

  return (
    <div className="space-y-5 pb-4 animate-tab-enter">
      <SettingsTabHeader
        subtitle={t.settingsTabWorkspaceDesc}
        onReset={onResetWorkspace}
        resetTestId="general-reset-btn"
      />

      {/* Card 1: List Density (Topmost) & Menu Item Counts */}
      <section
        aria-label={t.appearanceDensityLabel}
        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] divide-y divide-[var(--app-border)]"
      >
        <div data-setting-id="appearance-density" className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <LayoutList className="h-4 w-4 text-[var(--app-accent-text)] shrink-0" />
            <h3 className="text-sm font-semibold text-[var(--app-text)]">
              {t.appearanceDensityLabel}
            </h3>
          </div>
          <div
            data-btn-group="true"
            className="grid grid-cols-3 gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)] p-1"
          >
            {(
              [
                { id: 'compact' as ListDensity, label: t.appearanceDensityCompact },
                { id: 'comfortable' as ListDensity, label: t.appearanceDensityComfortable },
                { id: 'spacious' as ListDensity, label: t.appearanceDensitySpacious },
              ] as const
            ).map((opt) => {
              const active = listDensity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`density-${opt.id}`}
                  aria-pressed={active}
                  onClick={() => onChangeListDensity(opt.id)}
                  className={`h-8 cursor-pointer rounded-md border px-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--app-accent-border)] bg-[var(--app-accent-soft)] text-[var(--app-text)] font-semibold'
                      : 'border-transparent bg-transparent text-[var(--app-text-muted)] ag-hover-surface'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          data-setting-id="appearance-menu-counts"
          className="flex items-center justify-between gap-4 p-4 sm:px-5"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--app-text)]">{t.showMenuCountsTitle}</p>
            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{t.showMenuCountsDesc}</p>
          </div>
          <ToggleSwitch
            checked={showMenuCounts}
            onChange={onToggleShowMenuCounts}
            label={t.showMenuCountsTitle}
            testId="appearance-show-menu-counts-toggle"
          />
        </div>
      </section>

      {/* Card 1.25: Navigation Layout, Search Placement & Visible Sidebar Items */}
      <section
        aria-label={t.navLayoutSectionTitle}
        data-setting-id="general-navigation"
        data-testid="general-navigation-card"
        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] divide-y divide-[var(--app-border)]"
      >
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <PanelLeft className="h-4 w-4 text-[var(--app-accent-text)] shrink-0" />
            <h3 className="text-sm font-semibold text-[var(--app-text)]">
              {t.navLayoutSectionTitle}
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 @[460px]:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="general-nav-layout-mode"
                className="block text-xs font-medium text-[var(--app-text-muted)]"
              >
                {t.navLayoutModeLabel}
              </label>
              <SelectField
                id="general-nav-layout-mode"
                data-testid="general-nav-layout-mode-select"
                value={navLayoutMode}
                onChange={(e) => onChangeNavLayoutMode?.(e.target.value as NavLayoutMode)}
                wrapperClassName="w-full"
              >
                <option value="sidebar">{t.navLayoutSidebar}</option>
                <option value="tabs-topbar">{t.navLayoutTabsTopBar}</option>
                <option value="categories-topbar">{t.navLayoutCategoriesTopBar}</option>
              </SelectField>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="general-search-bar-mode"
                className="block text-xs font-medium text-[var(--app-text-muted)]"
              >
                {t.searchBarModeLabel}
              </label>
              <SelectField
                id="general-search-bar-mode"
                data-testid="general-search-bar-mode-select"
                value={searchBarMode}
                onChange={(e) => onChangeSearchBarMode?.(e.target.value as SearchBarMode)}
                wrapperClassName="w-full"
              >
                <option value="sidebar">{t.searchBarModeSidebar}</option>
                <option value="topbar">{t.searchBarModeTopBar}</option>
              </SelectField>
            </div>
          </div>
        </div>

        <div className="p-4 sm:px-5 space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--app-text)]">
              {t.sidebarVisibleItemsTitle}
            </p>
            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
              {t.sidebarVisibleItemsDesc}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'today' as SidebarHideableItem, label: t.today },
                { id: 'overdue' as SidebarHideableItem, label: t.overdue },
                { id: 'important' as SidebarHideableItem, label: t.important },
                { id: 'completed' as SidebarHideableItem, label: t.completed },
                { id: 'categories' as SidebarHideableItem, label: t.categories },
              ] as const
            ).map(({ id, label }) => {
              const visible = !hiddenSidebarItems.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`sidebar-visibility-${id}`}
                  aria-pressed={visible}
                  onClick={() => onToggleSidebarItemVisibility?.(id)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    visible
                      ? 'border-[var(--app-accent-border)] bg-[var(--app-accent-soft)] text-[var(--app-text)]'
                      : 'border-[var(--app-border)] bg-[var(--app-bg)] text-[var(--app-text-muted)] opacity-75 ag-hover-crisp'
                  }`}
                >
                  {visible ? (
                    <Eye className="h-3.5 w-3.5 shrink-0 text-[var(--app-accent-text)]" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" />
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Card 1.5: Task Text, Note Preview Lines & Spell Check */}
      <section
        aria-label={t.generalTextDisplayTitle}
        data-setting-id="general-text-display"
        data-testid="general-text-display-card"
        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] divide-y divide-[var(--app-border)]"
      >
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <AlignLeft className="h-4 w-4 text-[var(--app-accent-text)] shrink-0" />
            <h3 className="text-sm font-semibold text-[var(--app-text)]">
              {t.generalTextDisplayTitle}
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 @[460px]:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="general-task-title-lines"
                className="block text-xs font-medium text-[var(--app-text-muted)]"
              >
                {t.generalTaskTitleLinesLabel}
              </label>
              <SelectField
                id="general-task-title-lines"
                data-testid="general-task-title-lines-select"
                value={String(taskTitleLines)}
                onChange={(e) =>
                  onChangeTaskTitleLines?.(Number(e.target.value) as TaskTitleLinesOption)
                }
                wrapperClassName="w-full"
              >
                <option value="0">{t.generalLinesFull}</option>
                <option value="1">{t.generalLinesOne}</option>
                <option value="2">{t.generalLinesCount.replace('{n}', '2')}</option>
                <option value="3">{t.generalLinesCount.replace('{n}', '3')}</option>
              </SelectField>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="general-task-note-lines"
                className="block text-xs font-medium text-[var(--app-text-muted)]"
              >
                {t.generalTaskNoteLinesLabel}
              </label>
              <SelectField
                id="general-task-note-lines"
                data-testid="general-task-note-lines-select"
                value={String(taskNoteLines)}
                onChange={(e) =>
                  onChangeTaskNoteLines?.(Number(e.target.value) as TaskNoteLinesOption)
                }
                wrapperClassName="w-full"
              >
                <option value="-1">{t.generalLinesHidden}</option>
                <option value="1">{t.generalLinesOne}</option>
                <option value="2">{t.generalLinesCount.replace('{n}', '2')}</option>
                <option value="3">{t.generalLinesCount.replace('{n}', '3')}</option>
                <option value="0">{t.generalLinesFull}</option>
              </SelectField>
            </div>
          </div>
        </div>

        <div
          data-setting-id="general-spellcheck"
          className="flex items-center justify-between gap-4 p-4 sm:px-5"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--app-text)]">{t.generalSpellcheckTitle}</p>
            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{t.generalSpellcheckDesc}</p>
          </div>
          <ToggleSwitch
            checked={spellcheckEnabled}
            onChange={(next) => onToggleSpellcheckEnabled?.(next)}
            label={t.generalSpellcheckTitle}
            testId="general-spellcheck-toggle"
          />
        </div>
      </section>

      {/* Card 2: Startup & Task Defaults */}
      <section
        aria-label={t.generalWorkspaceDefaultsTitle}
        data-setting-id="general-defaults"
        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[var(--app-accent-text)] shrink-0" />
          <h3 className="text-sm font-semibold text-[var(--app-text)]">
            {t.generalWorkspaceDefaultsTitle}
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 @[460px]:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="general-startup-view"
              className="block text-xs font-medium text-[var(--app-text-muted)]"
            >
              {t.generalStartupViewLabel}
            </label>
            <SelectField
              id="general-startup-view"
              data-testid="general-startup-view-select"
              value={defaultStartupView}
              onChange={(e) => onChangeDefaultStartupView(e.target.value as DefaultStartupView)}
              wrapperClassName="w-full"
            >
              <option value="all">{t.allTasks}</option>
              <option value="today">{t.today}</option>
              <option value="overdue">{t.overdue}</option>
              <option value="important">{t.important}</option>
            </SelectField>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="general-default-layout"
              className="block text-xs font-medium text-[var(--app-text-muted)]"
            >
              {t.generalDefaultLayoutLabel}
            </label>
            <SelectField
              id="general-default-layout"
              data-testid="general-default-layout-select"
              value={defaultLayoutMode}
              onChange={(e) => onChangeDefaultLayoutMode(e.target.value as LayoutMode)}
              wrapperClassName="w-full"
            >
              <option value="list">{t.viewList}</option>
              <option value="kanban">{t.viewKanban}</option>
              <option value="calendar">{t.viewCalendar}</option>
            </SelectField>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="general-default-priority"
              className="block text-xs font-medium text-[var(--app-text-muted)]"
            >
              {t.generalDefaultPriorityLabel}
            </label>
            <SelectField
              id="general-default-priority"
              data-testid="general-default-priority-select"
              value={defaultPriority}
              onChange={(e) => onChangeDefaultPriority(e.target.value as Priority)}
              wrapperClassName="w-full"
            >
              <option value="low">{t.priorityLow}</option>
              <option value="normal">{t.priorityNormal}</option>
              <option value="high">{t.priorityHigh}</option>
            </SelectField>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="general-completed-behavior"
              className="block text-xs font-medium text-[var(--app-text-muted)]"
            >
              {t.generalCompletedBehaviorLabel}
            </label>
            <SelectField
              id="general-completed-behavior"
              data-testid="general-completed-behavior-select"
              value={completedTaskBehavior}
              onChange={(e) =>
                onChangeCompletedTaskBehavior(e.target.value as CompletedTaskBehavior)
              }
              wrapperClassName="w-full"
            >
              <option value="bottom">{t.generalCompletedBottom}</option>
              <option value="show">{t.generalCompletedShow}</option>
              <option value="hide">{t.generalCompletedHide}</option>
            </SelectField>
          </div>
        </div>
      </section>

      {/* Card 3: Customizable Priority Colors (High / Normal / Low) */}
      <section
        aria-label={t.priorityColorsTitle}
        data-setting-id="general-priority-colors"
        data-testid="priority-colors-card"
        className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-[var(--app-accent-text)] shrink-0" />
              <h3 className="text-sm font-semibold text-[var(--app-text)]">
                {t.priorityColorsTitle}
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[var(--app-text-muted)]">
              {t.priorityColorsDesc}
            </p>
          </div>

          {onResetPriorityColors && (
            <button
              type="button"
              data-testid="priority-colors-reset-btn"
              disabled={!isCustomized}
              onClick={() => {
                setActiveSpectrum(null);
                onResetPriorityColors();
              }}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)] px-2.5 text-xs font-medium text-[var(--app-text)] transition-colors ag-hover-crisp disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>{t.resetTabDefaultsButton}</span>
            </button>
          )}
        </div>

        <div>
          <div className="space-y-2.5">
            {PRIORITY_LEVEL_ORDER.map((level) => {
              const hex = priorityColors[level];
              const label = priorityLabels[level];
              const isSpectrumOpen = activeSpectrum === level;
              const paletteFg = getContrastingForeground(hex);

              return (
                <div
                  key={level}
                  data-testid={`priority-color-box-${level}`}
                  className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 rounded-xl border bg-[var(--app-bg)] px-3.5 py-3 transition-colors @[600px]:flex @[600px]:items-center @[600px]:justify-between @[600px]:px-4 ${
                    isSpectrumOpen ? 'border-[var(--app-accent)]' : 'border-[var(--app-border)]'
                  }`}
                >
                  {/* Priority Live Badge */}
                  <div className="col-start-1 row-start-1 flex shrink-0 items-center @[600px]:order-1 @[600px]:min-w-[100px]">
                    <span
                      data-testid={`priority-color-preview-${level}`}
                      className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap"
                      style={{
                        borderColor: `var(--app-priority-${level}-border)`,
                        backgroundColor: `var(--app-priority-${level}-soft)`,
                        color: `var(--app-priority-${level}-text)`,
                      }}
                    >
                      <ColorDot color={hex} size="xs" />
                      <span>{label}</span>
                    </span>
                  </div>

                  {/* 8 Generously Spaced Preset Swatches (Single Clean Row at All Widths) */}
                  <fieldset className="col-span-2 row-start-2 m-0 flex flex-wrap items-center gap-2 border-0 p-0 @[600px]:order-2">
                    <legend className="sr-only">{`${label} - ${t.priorityColorsTitle}`}</legend>
                    {PRIORITY_COLOR_SWATCHES.map((swatch) => {
                      const isSelected = hex.toLowerCase() === swatch.hex.toLowerCase();
                      const colorName = getCategoryColorDisplayName(swatch.hex, swatch.name);
                      const checkFg = getContrastingForeground(swatch.hex);
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          data-testid={`priority-swatch-${level}-${swatch.hex.slice(1)}`}
                          aria-pressed={isSelected}
                          aria-label={`${label}: ${colorName}`}
                          title={colorName}
                          onClick={() => onChangePriorityColor?.(level, swatch.hex)}
                          className={`flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-black/20 dark:border-white/25 transition-opacity ${
                            isSelected
                              ? 'ring-2 ring-[var(--app-text)]/85 ring-offset-1 ring-offset-[var(--app-bg)] shadow-sm'
                              : 'opacity-85 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {isSelected && (
                            <Check
                              className="h-3 w-3 stroke-[2.75]"
                              style={{ color: checkFg }}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </fieldset>

                  {/* Adaptive-Contrast Custom Spectrum Button + Single Editable HEX Field */}
                  <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-self-end gap-2 @[600px]:order-3">
                    <button
                      type="button"
                      data-keep-border="true"
                      data-testid={`priority-spectrum-toggle-${level}`}
                      aria-expanded={isSpectrumOpen}
                      aria-label={`${label} - ${t.customColorTitle}`}
                      title={t.customColorTitle}
                      onClick={() => setActiveSpectrum((prev) => (prev === level ? null : level))}
                      className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                        isSpectrumOpen
                          ? 'border-[var(--app-accent)] ring-2 ring-[var(--app-accent-ring)]'
                          : 'border-black/20 dark:border-white/25 hover:brightness-110'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      <Palette className="h-3.5 w-3.5" style={{ color: paletteFg }} />
                    </button>
                    <input
                      type="text"
                      data-testid={`priority-hex-input-${level}`}
                      value={hexDrafts[level]}
                      onFocus={() => setEditingHex(level)}
                      onChange={(e) => handleHexChange(level, e.target.value)}
                      onBlur={() => handleHexBlur(level)}
                      placeholder={DEFAULT_PRIORITY_COLORS[level].toUpperCase()}
                      maxLength={7}
                      spellCheck={false}
                      lang="en"
                      dir="ltr"
                      aria-label={`${label} - ${t.customColorHexLabel}`}
                      className="h-8 w-[90px] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 text-center font-mono-tabular text-xs font-medium uppercase text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] transition-colors focus:border-[var(--app-accent)] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Smoothly Animated Collapsible 2D HSV Custom Color Drawer */}
          <div
            className="app-collapsible"
            data-open={activeSpectrum && !spectrumPresence.isClosing ? 'true' : 'false'}
          >
            <div className="app-collapsible-inner">
              {spectrumPresence.shouldRender && displayedSpectrum && (
                <div className="pt-3">
                  <div
                    data-testid={activeSpectrum ? 'priority-spectrum-panel' : undefined}
                    className="rounded-xl border border-[var(--app-border)] bg-[var(--app-bg)] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ColorDot color={priorityColors[displayedSpectrum]} size="sm" />
                        <span className="truncate text-xs font-semibold text-[var(--app-text)]">
                          {priorityLabels[displayedSpectrum]} ({t.customColorTitle})
                        </span>
                      </div>
                      <button
                        type="button"
                        data-testid="priority-spectrum-close-btn"
                        onClick={() => setActiveSpectrum(null)}
                        aria-label={t.externalModalCloseButton}
                        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--app-text-muted)] ag-hover-crisp"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <ColorSpectrumPicker
                      value={priorityColors[displayedSpectrum]}
                      onChange={(hex) => onChangePriorityColor?.(displayedSpectrum, hex)}
                      hexInputLabel={`${priorityLabels[displayedSpectrum]} - ${t.customColorHexLabel}`}
                      hexInputTestId={`priority-spectrum-hex-${displayedSpectrum}`}
                      compact
                      hideFooter
                      paletteHeightClass="h-28"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
});
