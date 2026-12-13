import { useLayoutEffect } from 'react';

export default function PageStyle({ css }) {
  useLayoutEffect(() => {
    const tag = document.createElement('style');
    tag.textContent = css;
    document.head.appendChild(tag);
    return () => tag.remove();
  }, [css]);
  return null;
}
