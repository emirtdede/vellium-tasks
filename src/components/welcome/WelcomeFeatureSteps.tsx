import {
  Bell,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Cloud,
  Columns3,
  Hash,
  Keyboard,
  List,
  Lock,
  Moon,
  Shield,
  ShieldCheck,
  WifiOff,
  Zap,
} from 'lucide-react';
import type React from 'react';
import { useI18n } from '../../i18n/I18nContext';
import type { SettingsTabId } from '../../types';
import { DEFAULT_CUSTOM_SHORTCUTS, formatShortcutDisplay } from '../../utils/shortcuts';
import { BrandMark } from '../BrandMark';

interface WelcomeFeatureStepsProps {
  step: number;
  customShortcuts: Partial<typeof DEFAULT_CUSTOM_SHORTCUTS>;
  onComplete: (openSettingsTarget?: boolean | SettingsTabId) => void;
}

interface WelcomeFeatureRow {
  Icon: React.ComponentType<{ className?: string }>;
  title: string;
  badge?: string;
  desc: string;
  action?: React.ReactNode;
}

function WelcomeRowList({ rows }: { rows: WelcomeFeatureRow[] }) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-2.5 py-1">
      {rows.map(({ Icon, title, badge, desc, action }) => (
        <div
          key={title}
          className="flex flex-1 items-center gap-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-3"
        >
          <Icon className="h-5 w-5 shrink-0 text-[var(--app-accent-text)]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-sm font-semibold text-[var(--app-text)]">{title}</p>
              {badge && (
                <span
                  data-testid="welcome-optional-badge"
                  className="rounded-full border border-[var(--app-accent)]/35 bg-[var(--app-accent-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--app-accent-text)] shrink-0"
                >
                  {badge}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--app-text-muted)]">{desc}</p>
          </div>
          {action}
        </div>
      ))}
    </div>
  );
}

export function WelcomeFeatureSteps({
  step,
  customShortcuts,
  onComplete,
}: WelcomeFeatureStepsProps) {
  const { t, meta } = useI18n();

  const renderSettingsJump = (target: SettingsTabId, testId: string) => (
    <button
      type="button"
      data-testid={testId}
      onClick={() => onComplete(target)}
      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-1.5 text-xs font-medium text-[var(--app-text)] ag-hover-card-glow transition-colors whitespace-nowrap shrink-0 self-center"
    >
      <span>{t.settings}</span>
      <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180 shrink-0" />
    </button>
  );

  // Step 4/7 (index 3): Brand Intro - unchanged
  if (step === 3) {
    return (
      <div className="flex flex-1 flex-col items-center justify-between py-2 text-center">
        <div className="flex flex-1 flex-col items-center justify-center space-y-3.5">
          <BrandMark className="h-[72px] w-[72px]" />
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-[var(--app-text)]">
              Vellium Tasks · {t.appTitleSuffix}
            </p>
            <p className="text-xs text-[var(--app-text-muted)]">{t.settingsSubtitle}</p>
          </div>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-[var(--app-border)] pt-5">
          {[
            { Icon: WifiOff, label: t.welcomeBenefitOffline },
            { Icon: Zap, label: t.welcomeBenefitInstant },
            { Icon: ShieldCheck, label: t.welcomeBenefitPrivate },
          ].map(({ Icon, label }) => (
            <div key={label} className="flex flex-col items-center gap-2 text-center">
              <Icon className="h-5 w-5 text-[var(--app-accent-text)]" />
              <span className="text-xs font-medium leading-snug text-[var(--app-text-muted)]">
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Step 5/7 (index 4): 3 Views + Smart Capture & Core Shortcuts (balanced 50/50 vertical rhythm)
  if (step === 4) {
    return (
      <div className="flex flex-1 flex-col gap-3.5 py-0.5">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { Icon: List, title: t.viewList, desc: t.welcomeCardListDesc },
            { Icon: Columns3, title: t.viewKanban, desc: t.welcomeCardKanbanDesc },
            { Icon: Calendar, title: t.viewCalendar, desc: t.welcomeCardCalendarDesc },
          ].map(({ Icon, title, desc }) => (
            <div
              key={title}
              className="flex min-w-0 flex-col justify-center gap-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-bg)] p-4"
            >
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0 text-[var(--app-accent-text)]" />
                <span className="font-display text-sm font-semibold text-[var(--app-text)] truncate">
                  {title}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--app-text-muted)]">{desc}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-bg)] p-4">
          <div className="flex items-start gap-3">
            <span
              className="app-accent-bg mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--app-accent)', color: 'var(--app-accent-fg)' }}
            >
              <Check className="h-3 w-3" />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold text-[var(--app-text)] truncate">
                  Vellium Tasks · {t.today}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-medium text-[var(--app-accent-text)] shrink-0">
                  <Clock className="h-3.5 w-3.5" />
                  <span>14:30</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--app-text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{t.today}</span>
                </span>
                <span className="inline-flex items-center gap-0.5 text-[var(--app-accent-text)]">
                  <Hash className="h-3.5 w-3.5" />
                  <span>{t.important.toLocaleLowerCase(meta.intlLocale)}</span>
                </span>
                <span className="inline-flex items-center gap-0.5 text-[var(--app-accent-text)]">
                  <Hash className="h-3.5 w-3.5" />
                  <span>{t.priorityHigh.toLocaleLowerCase(meta.intlLocale)}</span>
                </span>
                <span className="ms-auto font-mono-tabular text-xs text-[var(--app-text-muted)]">
                  2 / 3 {t.subtaskCountUnit}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--app-border)] pt-3.5 sm:grid-cols-4">
            {[
              {
                keycap: formatShortcutDisplay(
                  customShortcuts.newTask || DEFAULT_CUSTOM_SHORTCUTS.newTask,
                ),
                label: t.shortcutNewTask,
              },
              {
                keycap: formatShortcutDisplay(
                  customShortcuts.search || DEFAULT_CUSTOM_SHORTCUTS.search,
                ),
                label: t.shortcutSearch,
              },
              {
                keycap: formatShortcutDisplay(
                  customShortcuts.commandPalette || DEFAULT_CUSTOM_SHORTCUTS.commandPalette,
                ),
                label: t.cmdPaletteAriaLabel,
              },
              {
                keycap: `${formatShortcutDisplay(customShortcuts.reorderUp || DEFAULT_CUSTOM_SHORTCUTS.reorderUp)} / ${formatShortcutDisplay(customShortcuts.reorderDown || DEFAULT_CUSTOM_SHORTCUTS.reorderDown)}`,
                label: t.shortcutReorder,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex min-w-0 flex-col items-center gap-1.5 text-center"
              >
                <kbd className="max-w-full truncate rounded-md border border-[var(--app-border)] bg-[var(--app-accent-soft)] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--app-accent-text)]">
                  {item.keycap}
                </kbd>
                <span className="line-clamp-1 text-[11px] text-[var(--app-text-muted)]">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Step 6/7 (index 5): Focus, Reminders & Keyboard Shortcuts
  if (step === 5) {
    return (
      <WelcomeRowList
        rows={[
          {
            Icon: Bell,
            title: t.welcomeFocusRemindersTitle,
            desc: t.welcomeFocusRemindersDesc,
          },
          {
            Icon: Moon,
            title: t.welcomeFocusQuietTitle,
            desc: t.welcomeFocusQuietDesc,
            action: renderSettingsJump('notifications', 'welcome-open-notifications'),
          },
          {
            Icon: Keyboard,
            title: t.keyboardShortcutsTitle,
            desc: t.globalQuickAddDesc,
            action: renderSettingsJump('shortcuts', 'welcome-open-shortcuts'),
          },
        ]}
      />
    );
  }

  // Step 7/7 (index 6): Privacy, Optional App Lock & Cloud Folder Backups
  if (step === 6) {
    return (
      <WelcomeRowList
        rows={[
          {
            Icon: Shield,
            title: t.welcomePrivacyLocalTitle,
            desc: `${t.welcomePrivacyLocalDesc} ${t.welcomePrivacyUndoDesc}`,
          },
          {
            Icon: Lock,
            title: t.appLockTitle,
            badge: t.welcomeOptionalBadge,
            desc: t.appLockDesc,
            action: renderSettingsJump('security', 'welcome-open-security'),
          },
          {
            Icon: Cloud,
            title: t.welcomePrivacyCloudTitle,
            desc: t.welcomePrivacyCloudDesc,
            action: renderSettingsJump('data', 'welcome-open-settings'),
          },
        ]}
      />
    );
  }

  return null;
}
