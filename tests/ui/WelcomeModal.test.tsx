import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WelcomeModal } from '../../src/components/WelcomeModal';
import { I18nProvider } from '../../src/i18n/I18nContext';
import type { LanguageCode } from '../../src/i18n/languages';
import { EN_DICTIONARY, TR_DICTIONARY } from '../../src/i18n/translations';
import type { SettingsTabId } from '../../src/types';

function renderWelcomeModal(
  onComplete: (openSettingsTarget?: boolean | SettingsTabId) => void = vi.fn(),
  language: LanguageCode = 'en',
) {
  return render(
    <I18nProvider lang={language} onChangeLanguage={vi.fn()}>
      <WelcomeModal onComplete={onComplete} />
    </I18nProvider>,
  );
}

function jumpToStep(stepNumber: number) {
  const tab = screen.getByRole('tab', { name: `${stepNumber} / 7` });
  fireEvent.click(tab);
}

describe('WelcomeModal 7-step onboarding guide (Balanced & Streamlined)', () => {
  it('renders 7 steps and preserves the first 4 setup steps (Language, Theme, App Icon, Brand Intro)', () => {
    renderWelcomeModal();

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(7);
    expect(screen.getByText('1 / 7')).toBeInTheDocument();

    expect(screen.getByTestId('welcome-selected-language')).toBeInTheDocument();
    expect(screen.queryByTestId('welcome-optional-badge')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('welcome-step-next'));
    expect(screen.getByText('2 / 7')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: EN_DICTIONARY.colorThemeTitle }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('welcome-step-next'));
    expect(screen.getByText('3 / 7')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: EN_DICTIONARY.appIconSectionTitle }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('welcome-step-next'));
    expect(screen.getByText('4 / 7')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: EN_DICTIONARY.welcomeStep1Title }),
    ).toBeInTheDocument();
  });

  it('presents 3 Views + Smart Capture, Focus/Shortcuts, and Privacy/App Lock in steps 5-7 with deep settings links', () => {
    const onComplete = vi.fn();
    renderWelcomeModal(onComplete, 'en');

    // Step 5: 3 Views & Smart Capture
    jumpToStep(5);
    expect(screen.getByText('5 / 7')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: EN_DICTIONARY.welcomeStep2Title }),
    ).toBeInTheDocument();
    expect(screen.getByText(EN_DICTIONARY.viewList)).toBeInTheDocument();
    expect(screen.getByText(EN_DICTIONARY.viewKanban)).toBeInTheDocument();
    expect(screen.getByText(EN_DICTIONARY.viewCalendar)).toBeInTheDocument();

    // Step 6: Focus, Notifications & Shortcuts
    jumpToStep(6);
    expect(screen.getByText('6 / 7')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: EN_DICTIONARY.welcomeFocusTitle }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('welcome-open-notifications'));
    expect(onComplete).toHaveBeenLastCalledWith('notifications');
    fireEvent.click(screen.getByTestId('welcome-open-shortcuts'));
    expect(onComplete).toHaveBeenLastCalledWith('shortcuts');

    // Step 7: Privacy, Optional App Lock & Cloud Backups + Start CTA
    jumpToStep(7);
    expect(screen.getByText('7 / 7')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: EN_DICTIONARY.welcomeStep4Title }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('welcome-optional-badge')).toHaveTextContent(
      EN_DICTIONARY.welcomeOptionalBadge,
    );
    fireEvent.click(screen.getByTestId('welcome-open-security'));
    expect(onComplete).toHaveBeenLastCalledWith('security');
    fireEvent.click(screen.getByTestId('welcome-open-settings'));
    expect(onComplete).toHaveBeenLastCalledWith('data');

    fireEvent.click(screen.getByTestId('welcome-step-start'));
    expect(onComplete).toHaveBeenLastCalledWith(false);
  });

  it('supports keyboard navigation, Skip button, and Escape dismissal', () => {
    const onComplete = vi.fn();
    renderWelcomeModal(onComplete, 'en');

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('2 / 7')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('1 / 7')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('welcome-step-skip'));
    expect(onComplete).toHaveBeenLastCalledWith(false);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onComplete).toHaveBeenCalledTimes(2);
  });

  it('renders warm end-user copy without developer acronyms on Turkish steps', () => {
    renderWelcomeModal(vi.fn(), 'tr');

    for (const stepNum of [5, 6, 7]) {
      jumpToStep(stepNum);
      const modalText = screen.getByTestId('welcome-modal').textContent ?? '';
      expect(modalText).not.toMatch(/SQLite|WASM|ONNX|FTS5|HMAC-SHA256|JSON-RPC|Eisenhower/i);
    }

    jumpToStep(7);
    expect(screen.getByTestId('welcome-optional-badge')).toHaveTextContent(
      TR_DICTIONARY.welcomeOptionalBadge,
    );
  });
});
