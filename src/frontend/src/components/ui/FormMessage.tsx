import { useTranslation } from 'react-i18next';
import { errorText } from '../../lib/errors';

interface FormMessageProps {
  /** Error of the last request. */
  error?: unknown;
  /** Text after a successful request. */
  success?: string | false;
}

/** The result of a form. */
export function FormMessage({ error, success }: FormMessageProps) {
  const { t } = useTranslation();
  const box = 'rounded-xl border p-3 text-sm font-medium';
  if (error) {
    return (
      <p role="alert" className={`${box} border-red-200 bg-red-50 text-red-800`}>
        {errorText(t, error)}
      </p>
    );
  }
  return success ? (
    <p role="status" className={`${box} border-green-200 bg-green-50 text-green-900`}>
      {success}
    </p>
  ) : null;
}
