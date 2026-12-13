import { useId } from 'react';
import './shared.css';

export default function FormInput({ label, error, as: Tag = 'input', children, ...props }) {
  const id = useId();
  return (
    <div className={`ax-field${error ? ' ax-field-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={Boolean(error)} {...props}>
        {children}
      </Tag>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
