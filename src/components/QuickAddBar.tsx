import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Flag,
  Folder,
  Hash,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api/client';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import { useI18n } from '../i18n/I18nContext';
import { usePreferencesSelector } from '../store/preferencesStore';
import type { Category, ParsedTaskResult, Priority } from '../types';
import { createClientId } from '../utils/id';
import {
  addDaysToDateString,
  formatTodoDateSchedule,
  matchesLocaleQuery,
  normalizeDateRange,
} from '../utils/todoLogic';
import { ColorDot } from './ColorDot';
import { DatePickerField } from './DatePickerField';

interface QuickAddBarProps {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  categories: Category[];
  todayStr: string;
  defaultCategoryId: string | null;
  defaultImportant: boolean;
  defaultDueDate: string | null;
  onAdd: (payload: {
    id?: string;
    title: string;
    notes?: string;
    priority: Priority;
    startDate?: string | null;
    dueDate: string | null;
    dueTime?: string | null;
    tags?: string[];
    subtasks?: Array<{ title: string; completed?: boolean }>;
    categoryId: string | null;
    important: boolean;
  }) => Promise<unknown>;
}

interface AtCategoryMatch {
  start: number;
  end: number;
  query: string;
}

const PRIORITY_CYCLE: Priority[] = ['normal', 'high', 'low'];

function findAtCategoryMention(text: string, caret: number): AtCategoryMatch | null {
  const safeCaret = Math.max(0, Math.min(caret, text.length));
  const before = text.slice(0, safeCaret);
  const match = /(^|\s)@([^\s@]*)$/.exec(before);
  if (!match) return null;
  const leadingSpaceLen = match[1]?.length ?? 0;
  const start = match.index + leadingSpaceLen;
  return {
    start,
    end: safeCaret,
    query: match[2] ?? '',
  };
}

export const QuickAddBar = React.memo(function QuickAddBar({
  inputRef,
  categories,
  todayStr,
  defaultCategoryId,
  defaultImportant,
  defaultDueDate,
  onAdd,
}: QuickAddBarProps) {
  const { t, meta } = useI18n();
  const defaultPriority = usePreferencesSelector((s) => s.defaultPriority, Object.is);
  const timeFormat = usePreferencesSelector((s) => s.timeFormat, Object.is);
  const spellcheckEnabled = usePreferencesSelector((s) => s.spellcheckEnabled, Object.is);
  const [title, setTitle] = useState('');
  const [caretPos, setCaretPos] = useState(0);
  const [atDismissedKey, setAtDismissedKey] = useState<string | null>(null);
  const [atHighlightedIdx, setAtHighlightedIdx] = useState(0);
  const [priority, setPriority] = useState<Priority>(defaultPriority);
  const [priorityManuallySet, setPriorityManuallySet] = useState(false);
  const [nlpResult, setNlpResult] = useState<ParsedTaskResult | null>(null);
  const [dismissedNlp, setDismissedNlp] = useState<{
    date?: boolean;
    time?: boolean;
    priority?: boolean;
    important?: boolean;
    tags?: string[];
  }>({});
  const nlpSeqRef = useRef(0);

  useEffect(() => {
    setPriority(defaultPriority);
    setPriorityManuallySet(false);
  }, [defaultPriority]);

  const [startDate, setStartDate] = useState<string | null>(null);
  const [dueDateOverride, setDueDateOverride] = useState<string | null | undefined>(undefined);
  const [dueTime, setDueTime] = useState<string | null>(null);
  const [categoryOverride, setCategoryOverride] = useState<string | null | undefined>(undefined);
  const [isCatMenuOpen, setIsCatMenuOpen] = useState(false);
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);
  const [catSearchQuery, setCatSearchQuery] = useState('');
  const [catHighlightedIdx, setCatHighlightedIdx] = useState(-1);
  const [datePopoverPos, setDatePopoverPos] = useState<{
    left: number;
    top: number;
    origin: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  }>({ left: 0, top: 0, origin: 'top-left' });
  const [catMenuPos, setCatMenuPos] = useState<{
    left: number;
    top: number;
    origin: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  }>({ left: 0, top: 0, origin: 'top-left' });
  const [atMenuPos, setAtMenuPos] = useState<{
    left: number;
    top: number;
    origin: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  }>({ left: 0, top: 0, origin: 'top-left' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const textareaRowRef = useRef<HTMLDivElement>(null);
  const atPortalRef = useRef<HTMLDivElement>(null);
  const atListRef = useRef<HTMLDivElement>(null);
  const catMenuRef = useRef<HTMLDivElement>(null);
  const catPortalRef = useRef<HTMLDivElement>(null);
  const catListRef = useRef<HTMLDivElement>(null);
  const catSearchRef = useRef<HTMLInputElement>(null);
  const catTriggerRef = useRef<HTMLButtonElement>(null);
  const wasCatMenuOpenRef = useRef(false);
  const datePopoverRef = useRef<HTMLDivElement>(null);
  const datePortalRef = useRef<HTMLDivElement>(null);
  const isSubmittingRef = useRef(false);
  const pendingTodoIdRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Auto-grow multi-line task input so long titles stay cleanly visible
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (!title) {
      el.style.height = '';
      return;
    }
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 24), 144)}px`;
  }, [title, inputRef]);

  // Live < 1 ms Pure-Rust deterministic quick-syntax parser (80ms debounced)
  useEffect(() => {
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      nlpSeqRef.current += 1;
      setNlpResult(null);
      setDismissedNlp({});
      return;
    }
    const reqSeq = ++nlpSeqRef.current;
    const timer = window.setTimeout(() => {
      void api
        .parseTaskNlp(trimmed, todayStr)
        .then((res) => {
          if (!isMountedRef.current || nlpSeqRef.current !== reqSeq) return;
          setNlpResult(res);
        })
        .catch(() => {
          if (isMountedRef.current && nlpSeqRef.current === reqSeq) {
            setNlpResult(null);
          }
        });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [title, todayStr]);

  const effectiveCategoryId = categoryOverride !== undefined ? categoryOverride : defaultCategoryId;
  const effectiveDueDate = dueDateOverride !== undefined ? dueDateOverride : defaultDueDate;

  // Deterministic `@category` autocomplete match at cursor
  const atMention = useMemo(() => {
    if (categories.length === 0) return null;
    return findAtCategoryMention(title, caretPos);
  }, [categories.length, title, caretPos]);

  const atMentionKey = atMention ? `${atMention.start}:${atMention.query}` : null;

  const atMentionMatches = useMemo(() => {
    if (!atMention) return [];
    const q = atMention.query.trim();
    if (!q) return categories;
    return categories.filter((cat) => matchesLocaleQuery(cat.name, q));
  }, [atMention, categories]);

  const isAtMenuOpen = Boolean(
    atMention && atMentionKey !== atDismissedKey && atMentionMatches.length > 0,
  );

  useEffect(() => {
    void atMentionKey;
    setAtHighlightedIdx(0);
  }, [atMentionKey]);

  const selectAtCategory = useCallback(
    (cat: Category) => {
      if (!atMention) return;
      const before = title.slice(0, atMention.start);
      const after = title.slice(atMention.end);
      const needsSingleSpace =
        before.length > 0 && after.length > 0 && !/\s$/.test(before) && !/^\s/.test(after);
      const trimmedBefore =
        before.endsWith(' ') && after.startsWith(' ') ? before.slice(0, -1) : before;
      const nextTitle = `${trimmedBefore}${needsSingleSpace ? ' ' : ''}${after}`;
      const nextCaret = trimmedBefore.length + (needsSingleSpace ? 1 : 0);

      setCategoryOverride(cat.id);
      setTitle(nextTitle);
      setCaretPos(nextCaret);
      setAtDismissedKey(null);
      window.requestAnimationFrame(() => {
        const el = inputRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(nextCaret, nextCaret);
        }
      });
    },
    [atMention, inputRef, title],
  );

  const showCatSearch = categories.length > 8;
  const filteredCatEntries = useMemo(() => {
    const base: Array<{ id: string | null; name: string; color?: string }> = [
      { id: null, name: t.uncategorized },
      ...categories.map((cat) => ({ id: cat.id, name: cat.name, color: cat.color })),
    ];
    const q = catSearchQuery.trim();
    if (!q) return base;
    return base.filter((entry) => matchesLocaleQuery(entry.name, q));
  }, [categories, catSearchQuery, t.uncategorized]);

  const computePortalPos = useCallback(
    (
      anchorEl: HTMLElement | null,
      portalEl: HTMLElement | null,
      fallbackW: number,
      fallbackH: number,
    ) => {
      if (!anchorEl) return null;
      const rect = anchorEl.getBoundingClientRect();
      const pad = 8;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const panelW = portalEl?.offsetWidth || fallbackW;
      const panelH = portalEl?.offsetHeight || fallbackH;
      const isRtl = document.documentElement.dir === 'rtl';

      let left = isRtl ? rect.right - panelW : rect.left;
      const alignEnd = isRtl || left + panelW > vw - pad;
      if (!isRtl && left + panelW > vw - pad) {
        left = rect.right - panelW;
      }
      left = Math.min(Math.max(pad, left), Math.max(pad, vw - panelW - pad));

      const spaceBelow = vh - rect.bottom - pad - 6;
      const spaceAbove = rect.top - pad - 6;
      const openUpward = spaceBelow < panelH && spaceAbove > spaceBelow;
      const top = openUpward
        ? Math.max(pad, rect.top - panelH - 6)
        : Math.min(Math.max(pad, vh - panelH - pad), rect.bottom + 6);

      const origin: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' =
        openUpward && alignEnd
          ? 'bottom-right'
          : openUpward
            ? 'bottom-left'
            : alignEnd
              ? 'top-right'
              : 'top-left';

      return { left, top, origin };
    },
    [],
  );

  const updateDatePopoverPos = useCallback(() => {
    const next = computePortalPos(datePopoverRef.current, datePortalRef.current, 256, 300);
    if (next) setDatePopoverPos(next);
  }, [computePortalPos]);

  const updateCatMenuPos = useCallback(() => {
    const next = computePortalPos(catMenuRef.current, catPortalRef.current, 210, 240);
    if (next) setCatMenuPos(next);
  }, [computePortalPos]);

  const updateAtMenuPos = useCallback(() => {
    const next = computePortalPos(textareaRowRef.current, atPortalRef.current, 240, 220);
    if (next) setAtMenuPos(next);
  }, [computePortalPos]);

  useLayoutEffect(() => {
    if (!isDatePopoverOpen) return;
    updateDatePopoverPos();
    const raf = window.requestAnimationFrame(updateDatePopoverPos);
    return () => window.cancelAnimationFrame(raf);
  }, [isDatePopoverOpen, updateDatePopoverPos]);

  const filteredCatCount = filteredCatEntries.length;
  useLayoutEffect(() => {
    if (!isCatMenuOpen) return;
    void filteredCatCount;
    updateCatMenuPos();
    const raf = window.requestAnimationFrame(updateCatMenuPos);
    return () => window.cancelAnimationFrame(raf);
  }, [isCatMenuOpen, filteredCatCount, updateCatMenuPos]);

  const atMatchCount = atMentionMatches.length;
  useLayoutEffect(() => {
    if (!isAtMenuOpen) return;
    void atMatchCount;
    updateAtMenuPos();
    const raf = window.requestAnimationFrame(updateAtMenuPos);
    return () => window.cancelAnimationFrame(raf);
  }, [isAtMenuOpen, atMatchCount, updateAtMenuPos]);

  useEffect(() => {
    if (!isAtMenuOpen) return;
    const itemEl = atListRef.current?.querySelector<HTMLElement>(
      `[data-at-idx="${atHighlightedIdx}"]`,
    );
    itemEl?.scrollIntoView?.({ block: 'nearest' });
  }, [isAtMenuOpen, atHighlightedIdx]);

  useEffect(() => {
    if (!isAtMenuOpen) return;
    const handleOutsideAt = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !textareaRowRef.current?.contains(target) &&
        !atPortalRef.current?.contains(target)
      ) {
        setAtDismissedKey(atMentionKey);
      }
    };
    const handleViewportChange = (e?: Event) => {
      if (e?.target instanceof Node && atPortalRef.current?.contains(e.target)) return;
      updateAtMenuPos();
    };
    document.addEventListener('mousedown', handleOutsideAt, true);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideAt, true);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [isAtMenuOpen, atMentionKey, updateAtMenuPos]);

  useEffect(() => {
    if (!isCatMenuOpen) {
      wasCatMenuOpenRef.current = false;
      setCatSearchQuery('');
      setCatHighlightedIdx(-1);
      return;
    }
    if (!wasCatMenuOpenRef.current) {
      wasCatMenuOpenRef.current = true;
      const selIdx = filteredCatEntries.findIndex((entry) => entry.id === effectiveCategoryId);
      setCatHighlightedIdx(Math.max(selIdx, 0));
      if (showCatSearch) {
        window.requestAnimationFrame(() => catSearchRef.current?.focus());
      }
    }
  }, [isCatMenuOpen, showCatSearch, filteredCatEntries, effectiveCategoryId]);

  useEffect(() => {
    if (!isCatMenuOpen || catHighlightedIdx < 0) return;
    const itemEl = catListRef.current?.querySelector<HTMLElement>(
      `[data-cat-idx="${catHighlightedIdx}"]`,
    );
    itemEl?.scrollIntoView?.({ block: 'nearest' });
  }, [isCatMenuOpen, catHighlightedIdx]);

  useEffect(() => {
    void defaultCategoryId;
    setCategoryOverride(undefined);
  }, [defaultCategoryId]);

  useEffect(() => {
    void defaultDueDate;
    setDueDateOverride(undefined);
    setStartDate(null);
    setDueTime(null);
  }, [defaultDueDate]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === effectiveCategoryId) ?? null,
    [categories, effectiveCategoryId],
  );

  useEffect(() => {
    if (!isCatMenuOpen && !isDatePopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      const inDatePickerPortal =
        target instanceof Element && Boolean(target.closest('[data-ag-datepicker-portal="true"]'));
      if (inDatePickerPortal) return;
      if (
        isCatMenuOpen &&
        target &&
        !catMenuRef.current?.contains(target) &&
        !catPortalRef.current?.contains(target)
      ) {
        setIsCatMenuOpen(false);
      }
      if (
        isDatePopoverOpen &&
        target &&
        !datePopoverRef.current?.contains(target) &&
        !datePortalRef.current?.contains(target)
      ) {
        setIsDatePopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.querySelector('[data-ag-datepicker-portal="true"]')) return;
        e.preventDefault();
        e.stopPropagation();
        if (isCatMenuOpen) {
          setIsCatMenuOpen(false);
          window.requestAnimationFrame(() => catTriggerRef.current?.focus());
        }
        if (isDatePopoverOpen) {
          setIsDatePopoverOpen(false);
        }
        return;
      }
      if (!isCatMenuOpen || filteredCatEntries.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setCatHighlightedIdx((prev) => (prev + 1) % filteredCatEntries.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setCatHighlightedIdx(
          (prev) => (prev - 1 + filteredCatEntries.length) % filteredCatEntries.length,
        );
      } else if (e.key === 'Home' && document.activeElement !== catSearchRef.current) {
        e.preventDefault();
        setCatHighlightedIdx(0);
      } else if (e.key === 'End' && document.activeElement !== catSearchRef.current) {
        e.preventDefault();
        setCatHighlightedIdx(filteredCatEntries.length - 1);
      } else if (e.key === 'Enter' && catHighlightedIdx >= 0) {
        const picked = filteredCatEntries[catHighlightedIdx];
        if (picked) {
          e.preventDefault();
          setCategoryOverride(picked.id);
          setIsCatMenuOpen(false);
          window.requestAnimationFrame(() => catTriggerRef.current?.focus());
        }
      }
    };
    const handleViewportChange = (e?: Event) => {
      if (
        e?.target instanceof Node &&
        (catPortalRef.current?.contains(e.target) || datePortalRef.current?.contains(e.target))
      ) {
        return;
      }
      if (isDatePopoverOpen) updateDatePopoverPos();
      if (isCatMenuOpen) updateCatMenuPos();
    };
    document.addEventListener('mousedown', handleOutside, true);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside, true);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [
    isCatMenuOpen,
    isDatePopoverOpen,
    filteredCatEntries,
    catHighlightedIdx,
    updateCatMenuPos,
    updateDatePopoverPos,
  ]);

  const activeNlp = useMemo(() => {
    const trimmed = title.trim();
    if (!nlpResult || nlpResult.rawInput.trim() !== trimmed) return null;
    const dueDate =
      !dismissedNlp.date && dueDateOverride === undefined && !startDate ? nlpResult.dueDate : null;
    const dueTimeVal = !dismissedNlp.time && !dueTime ? nlpResult.dueTime : null;
    const prio =
      !dismissedNlp.priority && !priorityManuallySet && nlpResult.priority
        ? nlpResult.priority
        : null;
    const imp = !dismissedNlp.important && nlpResult.important && !defaultImportant;
    const dismissedTags = new Set(dismissedNlp.tags ?? []);
    const tags = nlpResult.tags.filter((tg) => !dismissedTags.has(tg));
    const hasAnyChip = Boolean(dueDate || dueTimeVal || prio || imp || tags.length > 0);
    return {
      cleanTitle: hasAnyChip ? nlpResult.cleanTitle : trimmed,
      dueDate,
      dueTime: dueTimeVal,
      priority: prio,
      important: imp,
      tags,
      hasAnyChip,
    };
  }, [
    title,
    nlpResult,
    dismissedNlp,
    dueDateOverride,
    startDate,
    dueTime,
    priorityManuallySet,
    defaultImportant,
  ]);

  const submitCurrentTask = useCallback(async () => {
    if (isSubmittingRef.current) return;
    const trimmed = title.trim();
    if (!trimmed) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    const id = pendingTodoIdRef.current ?? createClientId('todo');
    pendingTodoIdRef.current = id;
    const finalDueDate = activeNlp?.dueDate ?? effectiveDueDate;
    const finalDueTime = activeNlp?.dueTime ?? dueTime;
    const finalPriority = activeNlp?.priority ?? priority;
    const finalImportant = defaultImportant || Boolean(activeNlp?.important);
    const finalTitle = (activeNlp?.cleanTitle || trimmed).replace(/\s*\r?\n\s*/g, ' ').trim();
    const finalTags = activeNlp && activeNlp.tags.length > 0 ? activeNlp.tags : undefined;
    const normalizedDates = normalizeDateRange(startDate, finalDueDate);

    try {
      await onAdd({
        id,
        title: finalTitle || trimmed,
        priority: finalPriority,
        startDate: normalizedDates.startDate,
        dueDate: normalizedDates.dueDate,
        dueTime: finalDueTime,
        tags: finalTags,
        categoryId: effectiveCategoryId,
        important: finalImportant,
      });
      if (!isMountedRef.current) return;
      nlpSeqRef.current += 1;
      setNlpResult(null);
      setDismissedNlp({});
      setTitle('');
      setCaretPos(0);
      setAtDismissedKey(null);
      setPriority(defaultPriority);
      setPriorityManuallySet(false);
      setStartDate(null);
      setDueDateOverride(undefined);
      setDueTime(null);
      setCategoryOverride(undefined);
      setIsDatePopoverOpen(false);
      pendingTodoIdRef.current = null;
    } catch {
      // Retain draft for safe idempotent retry
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  }, [
    title,
    activeNlp,
    effectiveDueDate,
    dueTime,
    priority,
    defaultImportant,
    effectiveCategoryId,
    startDate,
    onAdd,
    defaultPriority,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCurrentTask();
  };

  const cyclePriority = () => {
    const idx = PRIORITY_CYCLE.indexOf(priority);
    const nextPriority = PRIORITY_CYCLE[(idx + 1) % PRIORITY_CYCLE.length];
    if (nextPriority) {
      setPriority(nextPriority);
      setPriorityManuallySet(true);
    }
  };

  const tomorrowStr = useMemo(() => addDaysToDateString(todayStr, 1), [todayStr]);

  const cycleQuickDate = () => {
    if (!effectiveDueDate && !startDate) {
      setDueDateOverride(todayStr);
    } else if (effectiveDueDate === todayStr && !startDate) {
      setDueDateOverride(tomorrowStr);
    } else {
      setStartDate(null);
      setDueDateOverride(null);
    }
  };

  const scheduleInfo = useMemo(
    () =>
      formatTodoDateSchedule(
        startDate,
        effectiveDueDate,
        todayStr,
        meta.intlLocale,
        {
          today: t.today,
          tomorrow: t.tomorrow,
          yesterday: t.yesterday,
        },
        dueTime,
        timeFormat,
      ),
    [
      startDate,
      effectiveDueDate,
      dueTime,
      timeFormat,
      todayStr,
      meta.intlLocale,
      t.today,
      t.tomorrow,
      t.yesterday,
    ],
  );

  const dateLabel = scheduleInfo ? scheduleInfo.label : t.dateButton;
  const hasAnyDate = Boolean(startDate || effectiveDueDate);
  const priorityText =
    priority === 'high' ? t.priorityHigh : priority === 'low' ? t.priorityLow : t.priorityNormal;
  const datePopoverPresence = useAnimatedPresence(isDatePopoverOpen, 140);
  const catMenuPresence = useAnimatedPresence(isCatMenuOpen, 140);
  const atMenuPresence = useAnimatedPresence(isAtMenuOpen, 120);

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] transition-colors duration-150 focus-within:border-[var(--app-border-strong)]"
    >
      <div
        ref={textareaRowRef}
        className="flex items-start gap-2.5 px-3.5 py-2.5 @[520px]:gap-3 @[520px]:px-4 @[520px]:py-3"
      >
        <Plus
          className="mt-1.5 h-5 w-5 shrink-0 text-[var(--app-accent-text)]"
          aria-hidden="true"
        />
        <textarea
          ref={inputRef}
          rows={1}
          value={title}
          onChange={(e) => {
            const nextVal = e.target.value;
            setTitle(nextVal);
            setCaretPos(e.target.selectionStart ?? nextVal.length);
            if (!nextVal.trim()) setDismissedNlp({});
          }}
          onClick={(e) => setCaretPos(e.currentTarget.selectionStart ?? title.length)}
          onKeyUp={(e) => setCaretPos(e.currentTarget.selectionStart ?? title.length)}
          onSelect={(e) => setCaretPos(e.currentTarget.selectionStart ?? title.length)}
          onKeyDown={(e) => {
            if (isAtMenuOpen && atMentionMatches.length > 0) {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setAtHighlightedIdx((prev) => (prev + 1) % atMentionMatches.length);
                return;
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setAtHighlightedIdx(
                  (prev) => (prev - 1 + atMentionMatches.length) % atMentionMatches.length,
                );
                return;
              }
              if (
                (e.key === 'Enter' || e.key === 'Tab') &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                const picked = atMentionMatches[atHighlightedIdx] ?? atMentionMatches[0];
                if (picked) {
                  e.preventDefault();
                  selectAtCategory(picked);
                  return;
                }
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setAtDismissedKey(atMentionKey);
                return;
              }
            }
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submitCurrentTask();
            }
          }}
          spellCheck={spellcheckEnabled}
          lang={meta.intlLocale}
          placeholder={t.addTaskPlaceholder}
          aria-label={t.addTaskPlaceholder}
          aria-autocomplete={categories.length > 0 ? 'list' : undefined}
          className="min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-1 text-[15px] leading-6 text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!title.trim() || isSubmitting}
          className="app-accent-bg shrink-0 cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium whitespace-nowrap ag-hover-accent-glow disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-fg)' }}
        >
          {t.addButton}
        </button>
      </div>

      {/* Deterministic `@category` Inline Autocomplete Popover */}
      {atMenuPresence.shouldRender &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={atPortalRef}
            role="listbox"
            aria-label={t.categories}
            data-testid="quickadd-at-category-menu"
            data-menu-origin={atMenuPos.origin}
            style={{
              position: 'fixed',
              left: `${atMenuPos.left}px`,
              top: `${atMenuPos.top}px`,
              zIndex: 115,
            }}
            className={`app-menu-surface ag-menu-panel min-w-[220px] max-w-[min(300px,calc(100vw-16px))] ${
              atMenuPresence.isClosing
                ? 'animate-context-menu-out pointer-events-none'
                : 'animate-context-menu'
            }`}
          >
            <div
              ref={atListRef}
              className="max-h-[min(14rem,calc(100vh-120px))] space-y-0.5 overflow-y-auto p-1.5"
            >
              {atMentionMatches.map((cat, idx) => {
                const selected = effectiveCategoryId === cat.id;
                const highlighted = idx === atHighlightedIdx;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-testid={`at-category-option-${cat.id}`}
                    data-at-idx={idx}
                    data-selected={selected ? 'true' : undefined}
                    data-highlighted={highlighted ? 'true' : undefined}
                    onMouseEnter={() => setAtHighlightedIdx(idx)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectAtCategory(cat)}
                    className="ag-menu-item font-medium"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ColorDot color={cat.color} size="xs" />
                      <span className="truncate" title={cat.name}>
                        {cat.name}
                      </span>
                    </span>
                    {selected && (
                      <Check className="ms-2 h-3.5 w-3.5 shrink-0 text-[var(--app-accent-text)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}

      {/* Live < 1 ms Pure-Rust Quick-Syntax Chips (1-click dismissible) */}
      <div className="ag-collapse" data-open={activeNlp?.hasAnyChip ? 'true' : 'false'}>
        <div className="ag-collapse-inner">
          {activeNlp?.hasAnyChip && (
            <div
              data-testid="quickadd-nlp-chips"
              className="flex flex-wrap items-center gap-1.5 px-3.5 pb-2.5 text-[11.5px] @[520px]:px-4"
            >
              {(activeNlp.dueDate || activeNlp.dueTime) && (
                <span
                  data-testid="nlp-chip-schedule"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--app-accent)]/35 bg-[var(--app-accent-soft)] px-2 py-0.5 font-medium text-[var(--app-text)]"
                >
                  <Calendar className="h-3 w-3 shrink-0 text-[var(--app-accent-text)]" />
                  <span>
                    {formatTodoDateSchedule(
                      null,
                      activeNlp.dueDate,
                      todayStr,
                      meta.intlLocale,
                      { today: t.today, tomorrow: t.tomorrow, yesterday: t.yesterday },
                      activeNlp.dueTime,
                      timeFormat,
                    )?.label ?? [activeNlp.dueDate, activeNlp.dueTime].filter(Boolean).join(' ')}
                  </span>
                  <button
                    type="button"
                    data-testid="nlp-chip-schedule-dismiss"
                    onClick={() => {
                      setDismissedNlp((prev) => ({ ...prev, date: true, time: true }));
                      inputRef.current?.focus();
                    }}
                    aria-label={t.nlpDismissChip}
                    className="ms-0.5 cursor-pointer text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeNlp.priority && (
                <span
                  data-testid="nlp-chip-priority"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--app-border)] bg-[var(--app-bg)] px-2 py-0.5 font-medium"
                  style={{ color: `var(--app-priority-${activeNlp.priority}-text)` }}
                >
                  <Flag
                    className="h-3 w-3 shrink-0"
                    style={{ color: `var(--app-priority-${activeNlp.priority})` }}
                  />
                  <span>
                    {activeNlp.priority === 'high'
                      ? t.priorityHigh
                      : activeNlp.priority === 'low'
                        ? t.priorityLow
                        : t.priorityNormal}
                  </span>
                  <button
                    type="button"
                    data-testid="nlp-chip-priority-dismiss"
                    onClick={() => {
                      setDismissedNlp((prev) => ({ ...prev, priority: true }));
                      inputRef.current?.focus();
                    }}
                    aria-label={t.nlpDismissChip}
                    className="ms-0.5 cursor-pointer text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeNlp.important && (
                <span
                  data-testid="nlp-chip-important"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300"
                >
                  <Star className="h-3 w-3 shrink-0 fill-current" />
                  <span>{t.nlpImportantChip}</span>
                  <button
                    type="button"
                    data-testid="nlp-chip-important-dismiss"
                    onClick={() => {
                      setDismissedNlp((prev) => ({ ...prev, important: true }));
                      inputRef.current?.focus();
                    }}
                    aria-label={t.nlpDismissChip}
                    className="ms-0.5 cursor-pointer opacity-75 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeNlp.tags.map((tg) => (
                <span
                  key={tg}
                  data-testid={`nlp-chip-tag-${tg}`}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--app-border)] bg-[var(--app-bg)] px-2 py-0.5 font-medium text-[var(--app-accent-text)]"
                >
                  <Hash className="h-3 w-3 shrink-0" />
                  <span>{tg}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDismissedNlp((prev) => ({
                        ...prev,
                        tags: [...(prev.tags ?? []), tg],
                      }));
                      inputRef.current?.focus();
                    }}
                    aria-label={t.nlpDismissChip}
                    className="ms-0.5 cursor-pointer text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        data-gradient-transparent="true"
        className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-xl border-t border-[var(--app-border)] bg-[var(--app-surface-muted)]/60 px-3.5 py-2 text-xs @[520px]:gap-x-4 @[520px]:px-4"
      >
        <div ref={datePopoverRef} className="relative inline-flex items-center gap-1">
          <button
            type="button"
            onClick={cycleQuickDate}
            aria-label={`${t.dateButton}: ${dateLabel}`}
            className={`inline-flex cursor-pointer items-center gap-1.5 py-0.5 font-medium whitespace-nowrap transition-colors ${
              hasAnyDate
                ? 'text-[var(--app-accent-text)]'
                : 'text-[var(--app-text-muted)] ag-hover-surface'
            }`}
          >
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span>{dateLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDatePopoverOpen((prev) => !prev)}
            aria-expanded={isDatePopoverOpen}
            aria-label={`${t.startDateLabel} - ${t.dueDateLabel}`}
            title={`${t.startDateLabel} / ${t.dueDateLabel}`}
            className={`inline-flex h-5 w-5 cursor-pointer items-center justify-center transition-colors ${
              isDatePopoverOpen || (startDate && effectiveDueDate)
                ? 'text-[var(--app-accent-text)]'
                : 'text-[var(--app-text-muted)] ag-hover-crisp'
            }`}
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-180 ${
                isDatePopoverOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {datePopoverPresence.shouldRender &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                ref={datePortalRef}
                role="dialog"
                aria-label={`${t.startDateLabel} - ${t.dueDateLabel}`}
                data-testid="quickadd-date-popover"
                data-menu-origin={datePopoverPos.origin}
                style={{
                  position: 'fixed',
                  left: `${datePopoverPos.left}px`,
                  top: `${datePopoverPos.top}px`,
                  zIndex: 110,
                }}
                className={`app-menu-surface ag-menu-panel max-h-[calc(100vh-16px)] w-64 max-w-[calc(100vw-16px)] space-y-2.5 overflow-y-auto p-3 ${
                  datePopoverPresence.isClosing
                    ? 'animate-context-menu-out pointer-events-none'
                    : 'animate-context-menu'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-semibold text-[var(--app-text)]">
                    {t.dateButton}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsDatePopoverOpen(false)}
                    aria-label={t.closeMenu}
                    className="cursor-pointer text-[var(--app-text-muted)] ag-hover-crisp"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate(null);
                      setDueDateOverride(todayStr);
                    }}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      !startDate && effectiveDueDate === todayStr
                        ? 'border-[var(--app-accent-border)] bg-[var(--app-accent-soft)] text-[var(--app-text)]'
                        : 'border-[var(--app-border)] bg-[var(--app-bg)] text-[var(--app-text-muted)] ag-hover-card-glow'
                    }`}
                  >
                    {t.today}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate(null);
                      setDueDateOverride(tomorrowStr);
                    }}
                    className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      !startDate && effectiveDueDate === tomorrowStr
                        ? 'border-[var(--app-accent-border)] bg-[var(--app-accent-soft)] text-[var(--app-text)]'
                        : 'border-[var(--app-border)] bg-[var(--app-bg)] text-[var(--app-text-muted)] ag-hover-card-glow'
                    }`}
                  >
                    {t.tomorrow}
                  </button>
                  {hasAnyDate && (
                    <button
                      type="button"
                      onClick={() => {
                        setStartDate(null);
                        setDueDateOverride(null);
                        setDueTime(null);
                      }}
                      className="ms-auto cursor-pointer px-2 py-1 text-[11px] font-medium text-[var(--app-text-muted)] ag-hover-glow"
                    >
                      {t.clearDate}
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  <div>
                    <label
                      htmlFor="quick-add-start-date"
                      className="mb-1 block text-[11px] font-medium text-[var(--app-text-muted)]"
                    >
                      {t.startDateLabel}
                    </label>
                    <DatePickerField
                      id="quick-add-start-date"
                      testId="quick-add-start-date"
                      value={startDate ?? ''}
                      onChange={(val) => setStartDate(val || null)}
                      ariaLabel={t.startDateLabel}
                      hideInlineClear
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quick-add-due-date"
                      className="mb-1 block text-[11px] font-medium text-[var(--app-text-muted)]"
                    >
                      {t.dueDateLabel}
                    </label>
                    <DatePickerField
                      id="quick-add-due-date"
                      testId="quick-add-due-date"
                      value={effectiveDueDate ?? ''}
                      onChange={(val) => {
                        const nextVal = val || null;
                        setDueDateOverride(nextVal);
                        if (!nextVal && !startDate) setDueTime(null);
                      }}
                      ariaLabel={t.dueDateLabel}
                      hideInlineClear
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quick-add-due-time"
                      className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--app-text-muted)]"
                    >
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>{t.dueTimeLabel}</span>
                    </label>
                    <input
                      id="quick-add-due-time"
                      type="time"
                      value={dueTime ?? ''}
                      onChange={(e) => {
                        const val = e.target.value || null;
                        setDueTime(val);
                        if (val && !effectiveDueDate && !startDate) {
                          setDueDateOverride(todayStr);
                        }
                      }}
                      aria-label={t.dueTimeLabel}
                      className="w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)] px-2.5 py-1.5 text-xs text-[var(--app-text)] focus:border-[var(--app-border-strong)]"
                    />
                  </div>
                </div>

                <p className="text-[11px] leading-snug text-[var(--app-text-muted)]">
                  {t.optionalDateHint}
                </p>
              </div>,
              document.body,
            )}
        </div>

        <button
          type="button"
          onClick={cyclePriority}
          data-testid="quick-add-priority-btn"
          aria-label={`${t.priorityLabel}: ${priorityText}`}
          className="inline-flex cursor-pointer items-center gap-1.5 py-0.5 font-medium whitespace-nowrap transition-colors ag-hover-surface"
          style={{ color: `var(--app-priority-${priority}-text)` }}
        >
          <Flag
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: `var(--app-priority-${priority})` }}
          />
          <span>
            {t.priorityLabel}: {priorityText}
          </span>
        </button>

        {categories.length > 0 && (
          <div ref={catMenuRef} className="relative">
            <button
              ref={catTriggerRef}
              type="button"
              onClick={() => setIsCatMenuOpen((prev) => !prev)}
              aria-expanded={isCatMenuOpen}
              aria-haspopup="listbox"
              aria-label={`${t.categories}: ${selectedCategory?.name ?? t.uncategorized}`}
              className="inline-flex cursor-pointer items-center gap-1.5 py-0.5 font-medium whitespace-nowrap text-[var(--app-text-muted)] ag-hover-surface"
            >
              {selectedCategory ? (
                <ColorDot color={selectedCategory.color} size="xs" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="max-w-[120px] truncate">
                {selectedCategory?.name ?? t.uncategorized}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                  isCatMenuOpen ? 'rotate-180 text-[var(--app-text)]' : ''
                }`}
              />
            </button>

            {catMenuPresence.shouldRender &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  ref={catPortalRef}
                  role="listbox"
                  aria-label={t.categories}
                  data-testid="quickadd-category-menu"
                  data-menu-origin={catMenuPos.origin}
                  style={{
                    position: 'fixed',
                    left: `${catMenuPos.left}px`,
                    top: `${catMenuPos.top}px`,
                    zIndex: 110,
                  }}
                  className={`app-menu-surface ag-menu-panel min-w-[200px] max-w-[min(280px,calc(100vw-16px))] ${
                    catMenuPresence.isClosing
                      ? 'animate-context-menu-out pointer-events-none'
                      : 'animate-context-menu'
                  }`}
                >
                  {showCatSearch && (
                    <div className="ag-menu-search">
                      <Search className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-muted)]" />
                      <input
                        ref={catSearchRef}
                        type="text"
                        value={catSearchQuery}
                        onChange={(e) => {
                          setCatSearchQuery(e.target.value);
                          setCatHighlightedIdx(0);
                        }}
                        placeholder={t.searchPlaceholder || 'Search...'}
                        aria-label={t.searchPlaceholder || 'Search...'}
                        className="w-full min-w-0 bg-transparent text-xs text-[var(--app-text)] placeholder:text-[var(--app-text-muted)] outline-none"
                      />
                      {catSearchQuery && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setCatSearchQuery('');
                            setCatHighlightedIdx(0);
                            catSearchRef.current?.focus();
                          }}
                          aria-label={t.clearSearch}
                          className="shrink-0 cursor-pointer text-[var(--app-text-muted)] ag-hover-crisp"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}

                  <div
                    ref={catListRef}
                    className="max-h-[min(15rem,calc(100vh-120px))] space-y-0.5 overflow-y-auto p-1.5"
                  >
                    {filteredCatEntries.length === 0 ? (
                      <div className="px-3 py-3 text-center text-xs text-[var(--app-text-muted)]">
                        {t.cmdPaletteNoResults}
                      </div>
                    ) : (
                      filteredCatEntries.map((entry, idx) => {
                        const selected = effectiveCategoryId === entry.id;
                        const highlighted = idx === catHighlightedIdx;
                        return (
                          <button
                            key={entry.id ?? '__uncategorized__'}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            data-cat-idx={idx}
                            data-selected={selected ? 'true' : undefined}
                            data-highlighted={highlighted ? 'true' : undefined}
                            onMouseEnter={() => setCatHighlightedIdx(idx)}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setCategoryOverride(entry.id);
                              setIsCatMenuOpen(false);
                              window.requestAnimationFrame(() => catTriggerRef.current?.focus());
                            }}
                            className="ag-menu-item font-medium"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              {entry.color && <ColorDot color={entry.color} size="xs" />}
                              <span className="truncate" title={entry.name}>
                                {entry.name}
                              </span>
                            </span>
                            {selected && (
                              <Check className="ms-2 h-3.5 w-3.5 shrink-0 text-[var(--app-accent-text)]" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>,
                document.body,
              )}
          </div>
        )}

        <span className="ms-auto hidden text-[11px] text-[var(--app-text-muted)] @[540px]:inline">
          {t.instantSaveBadge}
        </span>
      </div>
    </form>
  );
});
