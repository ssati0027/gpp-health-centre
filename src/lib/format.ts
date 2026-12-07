export const inr = (n: number | string | null | undefined) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(
    Number(n ?? 0)
  );

export const fmtDateTime = (d: string | Date) =>
  new Date(d).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

// Today's date in India as YYYY-MM-DD
export const istToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
export const istMonthStart = () => istToday().slice(0, 8) + '01';

// Strip characters that break PostgREST .or() filters
export const cleanSearch = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim();
