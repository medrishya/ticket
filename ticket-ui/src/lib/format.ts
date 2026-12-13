export function formatCents(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(cents / 100);
}

const TIER_LABELS: Record<string, string> = {
  VIP: 'VIP',
  FRONT_ROW: 'Front row',
  GA: 'General Audience',
};

export function formatTierLabel(rawName?: string): string {
  if (!rawName) return 'Ticket Tier';
  const normalized = rawName.trim().toUpperCase();
  if (TIER_LABELS[normalized]) {
    return TIER_LABELS[normalized];
  }
  return rawName
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
