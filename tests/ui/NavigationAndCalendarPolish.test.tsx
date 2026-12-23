import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarPlannerView } from '../../src/components/boards/CalendarPlannerView';
import { DatePickerField } from '../../src/components/DatePickerField';
import { Sidebar } from '../../src/components/Sidebar';
import { AppearanceSettingsTab } from '../../src/components/settings/AppearanceSettingsTab';
import { GeneralSettingsTab } from '../../src/components/settings/GeneralSettingsTab';
import { TopBar } from '../../src/components/TopBar';
import { I18nProvider } from '../../src/i18n/I18nContext';
import { preferencesStore } from '../../src/store/preferencesStore';
import { createWorkspaceUiStore } from '../../src/store/workspaceUiStore';
import type { Category, Todo } from '../../src/types';
import { DEFAULT_GRADIENT } from '../../src/utils/themes';

const SAMPLE_CATEGORIES: Category[] = [
  {
    id: 'cat-work',
    name: 'Work',
    color: '#2563eb',
    pinned: false,
    sortOrder: 0,
    createdAt: '2026-11-01T10:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'cat-home',
    name: 'Home',
    color: '#059669',
    pinned: false,
    sortOrder: 1,
    createdAt: '2026-11-02T10:00:00.000Z',
    deletedAt: null,
  },
];

const SAMPLE_TODOS: Todo[] = [
  {
    id: 't1',
    title: 'Today work task',
    notes: '',
    completed: false,
    important: false,
    pinned: false,
    priority: 'normal',
    dueDate: '2026-11-19',
    categoryId: 'cat-work',
    sortOrder: 0,
    createdAt: '2026-11-19T08:00:00.000Z',
    updatedAt: '2026-11-19T08:00:00.000Z',
    deletedAt: null,
    subtasks: [],
  },
];

afterEach(() => {
  act(() => {
    preferencesStore.patchState({
      searchBarMode: 'sidebar',
      navLayoutMode: 'sidebar',
      hiddenSidebarItems: [],
      showMenuCounts: true,
    });
  });
  delete document.documentElement.dataset.colorDragging;
});

describe('Navigation layout modes, overdue view, custom color width & calendar polish', () => {
  it('renders Custom Color button at standard single-column width without col-span-2', () => {
    render(
      <I18nProvider lang="tr" onChangeLanguage={vi.fn()}>
        <AppearanceSettingsTab
          themeMode="dark"
          themeId="custom"
          windowBackdrop="none"
          customThemeColor="#1d4ed8"
          themeGradient={DEFAULT_GRADIENT}
          appIconMode="match-theme"
          appIconPresetId="black"
          customIconColor="#ad4040"
          appIconGradient={DEFAULT_GRADIENT}
          onChangeThemeMode={vi.fn()}
          onChangeThemeId={vi.fn()}
          onChangeWindowBackdrop={vi.fn()}
          onChangeCustomThemeColor={vi.fn()}
          onChangeThemeGradient={vi.fn()}
          onResetAppearance={vi.fn()}
        />
      </I18nProvider>,
    );

    const customBtn = screen.getByTestId('theme-custom-btn');
    expect(customBtn.className).not.toContain('col-span-2');
    expect(screen.getByTestId('custom-theme-hex-input')).toBeInTheDocument();
  });

  it('removes border box around year button in Calendar month-jump and DatePicker, and gives Calendar Today button visible hover feedback', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <I18nProvider lang="tr" onChangeLanguage={vi.fn()}>
        <CalendarPlannerView
          todos={SAMPLE_TODOS}
          categoryMap={new Map(SAMPLE_CATEGORIES.map((c) => [c.id, c]))}
          todayStr="2026-11-19"
          selectedTodoId={null}
          onSelectTodo={vi.fn()}
          onToggleComplete={vi.fn()}
          onToggleImportant={vi.fn()}
          onTogglePin={vi.fn()}
          onUpdateTodo={vi.fn().mockResolvedValue(true)}
          onTagClick={vi.fn()}
        />
      </I18nProvider>,
    );

    const todayBtn = screen.getByTestId('calendar-today-btn');
    expect(todayBtn.className).toContain('hover:bg-[var(--app-surface-hover)]');
    expect(todayBtn.className).toContain('cursor-pointer');

    await user.click(screen.getByTestId('calendar-month-year-trigger'));
    const yearToggle = screen.getByTestId('calendar-jump-mode-toggle');
    expect(yearToggle.className).toContain('border-transparent');
    expect(yearToggle.className).not.toContain('bg-[var(--app-accent-soft)]');
    unmount();

    render(
      <I18nProvider lang="tr" onChangeLanguage={vi.fn()}>
        <DatePickerField value="2026-11-19" onChange={vi.fn()} testId="test-dp" />
      </I18nProvider>,
    );

    await user.click(screen.getByTestId('test-dp'));
    await user.click(screen.getByTestId('datepicker-month-btn'));
    const dpYearBtn = screen.getByTestId('datepicker-year-btn');
    expect(dpYearBtn.className).toContain('border-transparent');
    expect(dpYearBtn.className).not.toContain('bg-[var(--app-accent-soft)]');
  });

  it('supports TopBar search icon (Ctrl+K), tabs-topbar mode, categories-topbar mode, and sidebar visibility toggles', async () => {
    const user = userEvent.setup();
    const onOpenCommandPalette = vi.fn();
    const onSelectView = vi.fn();
    const onClearCategoryScope = vi.fn();
    const counts = {
      smart: { all: 5, today: 2, overdue: 1, important: 1, completed: 2 },
      categories: { 'cat-work': 3, 'cat-home': 2 },
    };

    act(() => {
      preferencesStore.patchState({
        searchBarMode: 'topbar',
        navLayoutMode: 'tabs-topbar',
        hiddenSidebarItems: ['important'],
      });
    });

    const { rerender } = render(
      <I18nProvider lang="en" onChangeLanguage={vi.fn()}>
        <TopBar
          sidebarCollapsed={false}
          activeView={{ type: 'smart', id: 'all' }}
          scopedCategoryId="cat-work"
          categories={SAMPLE_CATEGORIES}
          counts={counts}
          onSelectView={onSelectView}
          onClearCategoryScope={onClearCategoryScope}
          onOpenCommandPalette={onOpenCommandPalette}
          onToggleSidebar={vi.fn()}
          onOpenSettings={vi.fn()}
          onOpenNotificationSettings={vi.fn()}
          onOpenGithubModal={vi.fn()}
          onOpenSponsorModal={vi.fn()}
        />
        <Sidebar
          activeView={{ type: 'smart', id: 'all' }}
          scopedCategoryId="cat-work"
          onSelectView={onSelectView}
          onClearCategoryScope={onClearCategoryScope}
          categories={SAMPLE_CATEGORIES}
          counts={counts}
          isCollapsed={false}
          onToggleCollapse={vi.fn()}
          searchQuery=""
          onSearchChange={vi.fn()}
          searchInputRef={React.createRef<HTMLInputElement>()}
          onOpenCommandPalette={onOpenCommandPalette}
          onCreateCategory={vi.fn().mockResolvedValue(undefined)}
          onUpdateCategory={vi.fn().mockResolvedValue(undefined)}
          onTogglePinCategory={vi.fn().mockResolvedValue(undefined)}
          onDeleteCategory={vi.fn().mockResolvedValue(undefined)}
          onReorderCategories={vi.fn()}
          isOpenMobile={false}
          onCloseMobile={vi.fn()}
        />
      </I18nProvider>,
    );

    // Search moved to TopBar icon and triggers Ctrl+K palette
    expect(screen.queryByTestId('sidebar-search-trigger')).toBeNull();
    await user.click(screen.getByTestId('topbar-search-btn'));
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1);

    // Smart tabs live in TopBar (with overdue visible and important hidden); Categories stay in Sidebar
    expect(screen.getByTestId('topbar-smart-tabs')).toBeInTheDocument();
    expect(screen.getByTestId('topbar-smart-overdue')).toBeInTheDocument();
    expect(screen.queryByTestId('topbar-smart-important')).toBeNull();
    expect(screen.queryByTestId('sidebar-smart-all')).toBeNull();
    expect(screen.getByTestId('sidebar-clear-category-scope-btn')).toBeInTheDocument();

    // Switch to categories-topbar: Categories move to TopBar, Smart tabs stay in Sidebar
    act(() => {
      preferencesStore.patchState({
        navLayoutMode: 'categories-topbar',
        hiddenSidebarItems: [],
      });
    });

    rerender(
      <I18nProvider lang="en" onChangeLanguage={vi.fn()}>
        <TopBar
          sidebarCollapsed={false}
          activeView={{ type: 'smart', id: 'overdue' }}
          scopedCategoryId="cat-work"
          categories={SAMPLE_CATEGORIES}
          counts={counts}
          onSelectView={onSelectView}
          onClearCategoryScope={onClearCategoryScope}
          onOpenCommandPalette={onOpenCommandPalette}
          onToggleSidebar={vi.fn()}
          onOpenSettings={vi.fn()}
          onOpenNotificationSettings={vi.fn()}
          onOpenGithubModal={vi.fn()}
          onOpenSponsorModal={vi.fn()}
        />
        <Sidebar
          activeView={{ type: 'smart', id: 'overdue' }}
          scopedCategoryId="cat-work"
          onSelectView={onSelectView}
          onClearCategoryScope={onClearCategoryScope}
          categories={SAMPLE_CATEGORIES}
          counts={counts}
          isCollapsed={false}
          onToggleCollapse={vi.fn()}
          searchQuery=""
          onSearchChange={vi.fn()}
          searchInputRef={React.createRef<HTMLInputElement>()}
          onOpenCommandPalette={onOpenCommandPalette}
          onCreateCategory={vi.fn().mockResolvedValue(undefined)}
          onUpdateCategory={vi.fn().mockResolvedValue(undefined)}
          onTogglePinCategory={vi.fn().mockResolvedValue(undefined)}
          onDeleteCategory={vi.fn().mockResolvedValue(undefined)}
          onReorderCategories={vi.fn()}
          isOpenMobile={false}
          onCloseMobile={vi.fn()}
        />
      </I18nProvider>,
    );

    expect(screen.getByTestId('topbar-categories-strip')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar-smart-overdue')).toBeInTheDocument();
    await user.click(screen.getByTestId('topbar-category-all'));
    expect(onClearCategoryScope).toHaveBeenCalledTimes(1);
  });

  it('scopes smart views to a selected category and clears back to global in workspaceUiStore & GeneralSettingsTab', async () => {
    const user = userEvent.setup();
    const store = createWorkspaceUiStore();
    store.selectView({ type: 'smart', id: 'today' });
    store.selectView({ type: 'category', id: 'cat-work' });
    expect(store.getState().scopedCategoryId).toBe('cat-work');
    expect(store.getState().activeView).toEqual({ type: 'smart', id: 'today' });

    // Switching smart tabs preserves active category scope
    store.selectView({ type: 'smart', id: 'overdue' });
    expect(store.getState().scopedCategoryId).toBe('cat-work');
    expect(store.getState().activeView).toEqual({ type: 'smart', id: 'overdue' });

    // Clicking the active category again clears scope back to global
    store.selectView({ type: 'category', id: 'cat-work' });
    expect(store.getState().scopedCategoryId).toBeNull();
    expect(store.getState().activeView).toEqual({ type: 'smart', id: 'overdue' });

    const onChangeNav = vi.fn();
    const onChangeSearch = vi.fn();
    const onToggleItem = vi.fn();
    render(
      <I18nProvider lang="tr" onChangeLanguage={vi.fn()}>
        <GeneralSettingsTab
          listDensity="comfortable"
          showMenuCounts={true}
          searchBarMode="sidebar"
          navLayoutMode="sidebar"
          hiddenSidebarItems={['completed']}
          defaultStartupView="all"
          defaultLayoutMode="list"
          defaultPriority="normal"
          completedTaskBehavior="bottom"
          onChangeListDensity={vi.fn()}
          onToggleShowMenuCounts={vi.fn()}
          onChangeSearchBarMode={onChangeSearch}
          onChangeNavLayoutMode={onChangeNav}
          onToggleSidebarItemVisibility={onToggleItem}
          onChangeDefaultStartupView={vi.fn()}
          onChangeDefaultLayoutMode={vi.fn()}
          onChangeDefaultPriority={vi.fn()}
          onChangeCompletedTaskBehavior={vi.fn()}
          onResetWorkspace={vi.fn()}
        />
      </I18nProvider>,
    );

    await user.click(screen.getByTestId('general-nav-layout-mode-select'));
    await user.click(screen.getByRole('option', { name: /Sekmeler üst barda/i }));
    expect(onChangeNav).toHaveBeenCalledWith('tabs-topbar');

    await user.click(screen.getByTestId('general-search-bar-mode-select'));
    await user.click(screen.getByRole('option', { name: /Üst barda ikon buton/i }));
    expect(onChangeSearch).toHaveBeenCalledWith('topbar');

    fireEvent.click(screen.getByTestId('sidebar-visibility-overdue'));
    expect(onToggleItem).toHaveBeenCalledWith('overdue');
  });
});
