import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../src/api/client';
import { QuickAddBar } from '../../src/components/QuickAddBar';
import { I18nProvider } from '../../src/i18n/I18nContext';
import type { Category } from '../../src/types';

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
    id: 'cat-tecton',
    name: 'tecton',
    color: '#7c3aed',
    pinned: false,
    sortOrder: 1,
    createdAt: '2026-11-01T10:00:00.000Z',
    deletedAt: null,
  },
];

describe('QuickAddBar (React 19 UI Contract)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('submits a trimmed multi-line textarea task payload with default category and renders no dictation buttons', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn().mockResolvedValue({ id: 'todo-1' });
    const inputRef = React.createRef<HTMLTextAreaElement>();

    render(
      <I18nProvider lang="en" onChangeLanguage={vi.fn()}>
        <QuickAddBar
          inputRef={inputRef}
          categories={SAMPLE_CATEGORIES}
          todayStr="2026-11-23"
          defaultCategoryId="cat-work"
          defaultImportant={false}
          defaultDueDate="2026-11-23"
          onAdd={onAdd}
        />
      </I18nProvider>,
    );

    const input = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(input.tagName).toBe('TEXTAREA');
    expect(screen.queryByTestId('quickadd-dictation-btn')).toBeNull();
    expect(screen.queryByTestId('quickadd-dictation-help-btn')).toBeNull();

    await user.type(input, '   {Enter}');
    expect(onAdd).not.toHaveBeenCalled();

    await user.type(input, 'Prepare Q4 architecture deck{Enter}');
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Prepare Q4 architecture deck',
        categoryId: 'cat-work',
        dueDate: '2026-11-23',
        priority: 'normal',
        important: false,
      }),
    );
    expect(input.value).toBe('');
  });

  it('cycles priority, toggles quick dates, configures date popover, and selects categories', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn().mockResolvedValue({ id: 'todo-2' });
    const inputRef = React.createRef<HTMLTextAreaElement>();

    render(
      <I18nProvider lang="en" onChangeLanguage={vi.fn()}>
        <QuickAddBar
          inputRef={inputRef}
          categories={[
            ...SAMPLE_CATEGORIES,
            {
              id: 'cat-personal',
              name: 'Personal',
              color: '#16a34a',
              pinned: false,
              sortOrder: 2,
              createdAt: '2026-11-01T10:00:00.000Z',
              deletedAt: null,
            },
          ]}
          todayStr="2026-11-23"
          defaultCategoryId={null}
          defaultImportant={true}
          defaultDueDate={null}
          onAdd={onAdd}
        />
      </I18nProvider>,
    );

    const priorityBtn = screen.getByRole('button', { name: /Priority/i });
    await user.click(priorityBtn);
    expect(priorityBtn).toHaveTextContent(/High/i);

    const dateBtn = screen.getByRole('button', { name: /^Date:/i });
    await user.click(dateBtn);
    expect(dateBtn).toHaveTextContent(/Today/i);
    await user.click(dateBtn);
    expect(dateBtn).toHaveTextContent(/Tomorrow/i);
    await user.click(dateBtn);
    expect(dateBtn).toHaveTextContent(/Date/i);

    const popoverToggle = screen.getByRole('button', { name: /Start Date/i });
    await user.click(popoverToggle);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Tomorrow$/i }));
    await user.click(screen.getByRole('button', { name: /Clear/i }));
    await user.click(screen.getByRole('button', { name: /^Today$/i }));

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const catTrigger = screen.getByRole('button', { name: /Categories:/i });
    await user.click(catTrigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: /Personal/i }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    const input = screen.getByRole('textbox');
    await user.type(input, 'Audit release checklist{Enter}');
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Audit release checklist',
        priority: 'high',
        dueDate: '2026-11-23',
        categoryId: 'cat-personal',
        important: true,
      }),
    );
  });

  it('preserves user title on failed submission for idempotent retry', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn().mockRejectedValueOnce(new Error('network error')).mockResolvedValueOnce({
      id: 'todo-retry',
    });
    const inputRef = React.createRef<HTMLTextAreaElement>();

    render(
      <I18nProvider lang="en" onChangeLanguage={vi.fn()}>
        <QuickAddBar
          inputRef={inputRef}
          categories={SAMPLE_CATEGORIES}
          todayStr="2026-11-23"
          defaultCategoryId={null}
          defaultImportant={false}
          defaultDueDate={null}
          onAdd={onAdd}
        />
      </I18nProvider>,
    );

    const input = screen.getByRole('textbox') as HTMLTextAreaElement;
    await user.type(input, 'Retryable task{Enter}');
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(input.value).toBe('Retryable task');

    await user.type(input, '{Enter}');
    expect(onAdd).toHaveBeenCalledTimes(2);
    expect(onAdd.mock.calls[0]?.[0]?.id).toBe(onAdd.mock.calls[1]?.[0]?.id);
    expect(input.value).toBe('');
  });

  it('displays deterministic Rust quick-syntax chips, supports 1-click dismiss, and submits cleanly', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn().mockResolvedValue({ id: 'todo-nlp-1' });
    const inputRef = React.createRef<HTMLTextAreaElement>();

    vi.spyOn(api, 'parseTaskNlp').mockResolvedValue({
      rawInput: "Gelecek Pazartesi 1.30'da önemli toplantım #iş",
      cleanTitle: 'Önemli toplantım',
      dueDate: '2026-12-21',
      dueTime: '13:30',
      priority: 'high',
      important: true,
      tags: ['iş'],
      matchedDatePhrase: 'Gelecek Pazartesi',
      matchedTimePhrase: "1.30'da",
      matchedPriorityPhrase: 'önemli',
      latencyUs: 120,
    });

    render(
      <I18nProvider lang="tr" onChangeLanguage={vi.fn()}>
        <QuickAddBar
          inputRef={inputRef}
          categories={SAMPLE_CATEGORIES}
          todayStr="2026-12-18"
          defaultCategoryId={null}
          defaultImportant={false}
          defaultDueDate={null}
          onAdd={onAdd}
        />
      </I18nProvider>,
    );

    const input = screen.getByRole('textbox');
    await user.type(input, "Gelecek Pazartesi 1.30'da önemli toplantım #iş");

    expect(await screen.findByTestId('quickadd-nlp-chips')).toBeInTheDocument();
    expect(screen.getByTestId('nlp-chip-schedule')).toBeInTheDocument();
    expect(screen.getByTestId('nlp-chip-priority')).toBeInTheDocument();
    expect(screen.getByTestId('nlp-chip-important')).toBeInTheDocument();
    expect(screen.getByTestId('nlp-chip-tag-iş')).toBeInTheDocument();

    // Dismiss priority chip only -> priority falls back to normal while schedule/important/tags remain
    await user.click(screen.getByTestId('nlp-chip-priority-dismiss'));
    expect(screen.queryByTestId('nlp-chip-priority')).not.toBeInTheDocument();

    await user.keyboard('{Enter}');
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Önemli toplantım',
        dueDate: '2026-12-21',
        dueTime: '13:30',
        priority: 'normal',
        important: true,
        tags: ['iş'],
        categoryId: null,
      }),
    );
  });

  it('opens deterministic @category autocomplete, strips @query on Enter, ignores emails, and submits with selected category', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn().mockResolvedValue({ id: 'todo-at-cat' });
    const inputRef = React.createRef<HTMLTextAreaElement>();
    vi.spyOn(api, 'parseTaskNlp').mockResolvedValue(null);

    render(
      <I18nProvider lang="en" onChangeLanguage={vi.fn()}>
        <QuickAddBar
          inputRef={inputRef}
          categories={SAMPLE_CATEGORIES}
          todayStr="2026-12-18"
          defaultCategoryId={null}
          defaultImportant={false}
          defaultDueDate={null}
          onAdd={onAdd}
        />
      </I18nProvider>,
    );

    const input = screen.getByRole('textbox') as HTMLTextAreaElement;

    // Email address must NOT trigger @category popover
    await user.type(input, 'Email support@vellium.dev');
    expect(screen.queryByTestId('quickadd-at-category-menu')).not.toBeInTheDocument();

    // Typing " @tec" opens popover filtered deterministically to "tecton"
    await user.type(input, ' @tec');
    expect(await screen.findByTestId('quickadd-at-category-menu')).toBeInTheDocument();
    expect(screen.getByTestId('at-category-option-cat-tecton')).toBeInTheDocument();
    expect(screen.queryByTestId('at-category-option-cat-work')).not.toBeInTheDocument();

    // Pressing Enter selects the category and strips @tec cleanly without premature submit
    await user.keyboard('{Enter}');
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.queryByTestId('quickadd-at-category-menu')).not.toBeInTheDocument();
    expect(input.value).toBe('Email support@vellium.dev ');

    // Pressing Enter again submits the clean task in the selected category
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Email support@vellium.dev',
        categoryId: 'cat-tecton',
      }),
    );
  });
});
