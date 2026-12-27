import { useCallback, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDismiss } from '../../hooks/useDismiss';
import { LANGUAGE_NATIVE_NAMES, LANGUAGE_SHORT, setUiLanguage } from '../../i18n';
import { UI_LANGUAGES, useSettings } from '../../lib/settings';
import { focusRing } from '../ui/styles';

export function LanguageMenu() {
  const { t } = useTranslation();
  const { uiLanguage } = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`${t('language.label')}: ${LANGUAGE_SHORT[uiLanguage]}`}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-50 ${focusRing}`}
      >
        <Globe aria-hidden="true" className="h-5 w-5" />
        <span aria-hidden="true">{LANGUAGE_SHORT[uiLanguage]}</span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 text-slate-600" />
      </button>
      {open && (
        <ul
          role="menu"
          aria-label={t('language.label')}
          className="absolute right-0 z-40 mt-2 w-52 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          {UI_LANGUAGES.map((lng) => (
            <li key={lng} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={uiLanguage === lng}
                lang={lng}
                onClick={() => {
                  setUiLanguage(lng);
                  setOpen(false);
                }}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-slate-50 ${focusRing}`}
              >
                <span className="w-7 text-xs font-bold text-slate-600">{LANGUAGE_SHORT[lng]}</span>
                <span className="flex-1 font-medium text-slate-900">
                  {LANGUAGE_NATIVE_NAMES[lng]}
                </span>
                {uiLanguage === lng && (
                  <Check aria-hidden="true" className="h-4 w-4 text-blue-700" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
