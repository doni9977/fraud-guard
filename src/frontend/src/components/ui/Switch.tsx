import { focusRing } from './styles';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      // "before" makes the touch target 48 px high (NFR-07).
      className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition before:absolute before:-inset-2 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${
        checked ? 'bg-blue-700' : 'bg-slate-300'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-6 w-6 rounded-full bg-white shadow transition ${
          checked ? 'translate-x-7' : 'translate-x-1'
        }`}
      />
    </button>
  );
}
