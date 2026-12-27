import { useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Bell,
  Globe,
  KeyRound,
  Lock,
  Send,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { deleteAnalyses } from '../api/analyses';
import { AccountRequired } from '../components/account/AccountRequired';
import { ProfileForm } from '../components/settings/ProfileForm';
import { SectionCard, type SectionId } from '../components/settings/SectionCard';
import { SecuritySettings } from '../components/settings/SecuritySettings';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Switch } from '../components/ui/Switch';
import { btnDanger, btnSecondary, focusRing, pill } from '../components/ui/styles';
import { LANGUAGE_NATIVE_NAMES, LANGUAGE_SHORT, setUiLanguage } from '../i18n';
import { useAuth } from '../lib/auth';
import { forgetAllAnalyses } from '../lib/localData';
import { UI_LANGUAGES, updateSettings, useSettings } from '../lib/settings';

function ToggleRow({
  icon: Icon,
  title,
  text,
  control,
  extra,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  control: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 border-b border-slate-100 py-4 last:border-b-0">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-700">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-900">{title}</p>
        <p className="text-sm text-slate-600">{text}</p>
        {extra}
      </div>
      {control}
    </div>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const settings = useSettings();
  const queryClient = useQueryClient();
  const [active, setActive] = useState<SectionId>('profile');
  const [browserBlocked, setBrowserBlocked] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deletion, setDeletion] = useState<'pending' | 'done' | 'failed' | null>(null);
  const sections: SectionId[] = [
    'profile',
    ...(user ? (['security'] as const) : []),
    'notifications',
    'privacy',
    'language',
  ];

  const goTo = (id: SectionId) => {
    setActive(id);
    document
      .getElementById(`settings-${id}`)
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const toggleBrowser = async (checked: boolean) => {
    if (!checked) {
      updateSettings({ browserNotifications: false });
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserBlocked(true);
      return;
    }
    const permission = await Notification.requestPermission();
    const granted = permission === 'granted';
    setBrowserBlocked(!granted);
    updateSettings({ browserNotifications: granted });
  };

  const deleteMetadata = async () => {
    setDeletion('pending');
    try {
      await deleteAnalyses();
      forgetAllAnalyses();
      queryClient.removeQueries({ queryKey: ['account'] });
      setDeletion('done');
    } catch {
      setDeletion('failed');
    }
    setConfirmOpen(false);
  };

  return (
    <div>
      <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />

      <div className="grid gap-6 lg:grid-cols-4">
        <nav
          aria-label={t('settings.sections')}
          className="min-w-0 lg:sticky lg:top-28 lg:self-start"
        >
          <ul className="flex gap-2 overflow-x-auto lg:flex-col">
            {sections.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => goTo(id)}
                  aria-current={active === id ? 'true' : undefined}
                  className={`min-h-12 w-full whitespace-nowrap rounded-xl px-4 text-left font-semibold ${focusRing} ${
                    active === id ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t(`settings.${id}.title`)}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6 lg:col-span-3">
          <SectionCard
            id="profile"
            icon={UserRound}
            title={t('settings.profile.title')}
            subtitle={t('settings.profile.subtitle')}
          >
            <AccountRequired reason={t('settings.profile.guest')}>
              {user && <ProfileForm key={user.id} user={user} />}
            </AccountRequired>
          </SectionCard>

          {user && (
            <SectionCard
              id="security"
              icon={KeyRound}
              title={t('settings.security.title')}
              subtitle={t('settings.security.subtitle')}
            >
              <SecuritySettings user={user} />
            </SectionCard>
          )}

          <SectionCard
            id="notifications"
            icon={Bell}
            title={t('settings.notifications.title')}
            subtitle={t('settings.notifications.subtitle')}
          >
            <ToggleRow
              icon={AlertTriangle}
              title={t('settings.notifications.highRisk')}
              text={t('settings.notifications.highRiskText')}
              control={
                <Switch
                  checked={settings.highRiskWarnings}
                  onChange={(checked) => updateSettings({ highRiskWarnings: checked })}
                  label={t('settings.notifications.highRisk')}
                />
              }
            />
            <ToggleRow
              icon={Globe}
              title={t('settings.notifications.browser')}
              text={t('settings.notifications.browserText')}
              extra={
                browserBlocked && (
                  <p role="status" className="mt-1 text-sm font-medium text-amber-800">
                    {t('settings.notifications.browserBlocked')}
                  </p>
                )
              }
              control={
                <Switch
                  checked={settings.browserNotifications}
                  onChange={(checked) => void toggleBrowser(checked)}
                  label={t('settings.notifications.browser')}
                />
              }
            />
            <ToggleRow
              icon={Send}
              title={t('settings.notifications.telegram')}
              text={t('settings.notifications.telegramText')}
              extra={
                <span className={`${pill} mt-2 bg-slate-100 text-slate-700`}>
                  {t('sources.planned')}
                </span>
              }
              control={
                <Switch
                  checked={false}
                  onChange={() => undefined}
                  label={t('settings.notifications.telegram')}
                  disabled
                />
              }
            />
          </SectionCard>

          <SectionCard
            id="privacy"
            icon={Lock}
            title={t('settings.privacy.title')}
            subtitle={t('settings.privacy.subtitle')}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
              <div>
                <p className="font-semibold text-slate-900">{t('settings.privacy.retention')}</p>
                <p className="text-sm text-slate-600">{t('settings.privacy.retentionText')}</p>
              </div>
              <span className={`${pill} bg-green-100 text-green-800`}>
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-green-700" />
                {t('settings.privacy.disabled')}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-5">
              <div>
                <p className="font-semibold text-slate-900">{t('settings.privacy.sources')}</p>
                <p className="text-sm text-slate-600">{t('settings.privacy.sourcesText')}</p>
              </div>
              <Link to="/sources" className={btnSecondary}>
                {t('settings.privacy.manage')}
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-semibold text-red-950">{t('settings.privacy.deleteTitle')}</p>
                <p className="text-sm text-red-900">
                  {t(user ? 'settings.privacy.deleteTextAccount' : 'settings.privacy.deleteText')}
                </p>
              </div>
              <button type="button" onClick={() => setConfirmOpen(true)} className={btnDanger}>
                {t('settings.privacy.delete')}
              </button>
            </div>
            <p
              role="status"
              className={`mt-3 text-sm font-medium ${deletion === 'failed' ? 'text-red-700' : 'text-green-800'}`}
            >
              {deletion === 'done'
                ? t('settings.privacy.deleted')
                : deletion === 'failed'
                  ? t('settings.privacy.deleteFailed')
                  : ''}
            </p>
          </SectionCard>

          <SectionCard
            id="language"
            icon={Globe}
            title={t('settings.language.title')}
            subtitle={t('settings.language.subtitle')}
          >
            <div
              role="radiogroup"
              aria-label={t('settings.language.title')}
              className="grid gap-3 md:grid-cols-3"
            >
              {UI_LANGUAGES.map((lng) => {
                const checked = settings.uiLanguage === lng;
                return (
                  <button
                    key={lng}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    lang={lng}
                    onClick={() => setUiLanguage(lng)}
                    className={`flex min-h-16 items-center gap-3 rounded-xl border p-4 text-left ${focusRing} ${
                      checked ? 'border-blue-300 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                      {LANGUAGE_SHORT[lng]}
                    </span>
                    <span>
                      <span className="block font-semibold text-slate-900">
                        {LANGUAGE_NATIVE_NAMES[lng]}
                      </span>
                      <span className="block text-sm text-slate-600">
                        {t(`language.sub.${lng}`)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </SectionCard>
        </div>
      </div>

      {confirmOpen && (
        <Modal
          title={t('settings.privacy.confirmTitle')}
          onClose={() => setConfirmOpen(false)}
          size="sm"
        >
          <p className="text-slate-700">{t('settings.privacy.confirmText')}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setConfirmOpen(false)} className={btnSecondary}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => void deleteMetadata()}
              disabled={deletion === 'pending'}
              className={btnDanger}
            >
              {t('settings.privacy.confirm')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
