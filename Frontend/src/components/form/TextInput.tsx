import type { InputHTMLAttributes, ReactNode } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon?: ReactNode;
  error?: string;
  hint?: string;
};

export default function TextInput({ label, icon, error, hint, id, ...rest }: Props) {
  return (
    <div className={`field-group ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className={`input-wrap ${icon ? '' : 'input-wrap--plain'}`}>
        {icon && <span className="input-icon">{icon}</span>}
        <input id={id} {...rest} aria-invalid={!!error} />
      </div>
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}
