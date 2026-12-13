import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import './shared.css';

export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="ax-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ax-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="ax-modal-head">
          <h2>{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="ax-modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
