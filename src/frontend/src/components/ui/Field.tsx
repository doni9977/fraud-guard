import { useId, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { focusRing, input, label as labelClass } from './styles';

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'className'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}

/** A labelled text field. A password can be shown, which helps on a phone keyboard. */
export function Field({ label, value, onChange, hint, type = 'text', ...rest }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const [visible, setVisible] = useState(false);
  const secret = type === 'password';
  const Icon = visible ? EyeOff : Eye;

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          {...rest}
          id={id}
          type={secret && visible ? 'text' : type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${input} read-only:bg-slate-50 ${secret ? 'pr-14' : ''}`}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={t(visible ? 'account.hidePassword' : 'account.showPassword')}
            className={`absolute right-0 top-0 inline-flex h-12 w-12 items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 ${focusRing}`}
          >
            <Icon aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-slate-600">
          {hint}
        </p>
      )}
    </div>
  );
}
