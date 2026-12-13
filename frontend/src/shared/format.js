export const money = (n) =>
  Number(n || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
export const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const thisMonth = () => today().slice(0, 7);
export const showDate = (value) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

const COLORS = ['#d8bd8a', '#b7d6bd', '#d99b91', '#9fb8d6', '#c4a6d6', '#e0c07a', '#8fc7c0', '#d6a38a', '#a9c98f', '#cfa0b8'];
export const categoryColor = (name = '') => {
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  return COLORS[hash % COLORS.length];
};
