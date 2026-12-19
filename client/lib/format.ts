const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => dateOnly.format(new Date(iso));

// "IN_REVIEW" -> "In review"
export function humanize(value: string) {
  const text = value.replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDuration(totalSeconds: number) {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  return [
    days && `${days}d`,
    hours && `${hours}h`,
    !days && minutes && `${minutes}m`,
  ]
    .filter(Boolean)
    .join(' ');
}

export const safeRedirectPath = (next: string | null) =>
  next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
    ? next
    : '/tickets';
