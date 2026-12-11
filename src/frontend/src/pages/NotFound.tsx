import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { btnPrimary, card } from '../components/ui/styles';

export function NotFound() {
  const { t } = useTranslation();
  return (
    <div className={`${card} p-8`}>
      <h1 className="text-2xl font-semibold text-slate-900">{t('notFound.heading')}</h1>
      <Link to="/" className={`${btnPrimary} mt-6`}>
        {t('notFound.back')}
      </Link>
    </div>
  );
}
