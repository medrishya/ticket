export type TicketTierName = 'VIP' | 'Front Row' | 'GA';

export interface TicketTier {
  id: string;
  name: TicketTierName;
  priceCents: number;
  totalQuantity: number;
  availableQuantity: number;
}

export interface Concert {
  id: string;
  title: string;
  artist: string;
  venue: string;
  startsAt: string; // ISO 8601 string
  tiers: TicketTier[];
}

export interface ReservationRequest {
  concertId: string;
  tierId: string;
  userId: string;
  quantity: number;
}

export interface ReservationResponse {
  reservationId: string;
  status: 'PENDING' | 'CONFIRMED' | 'EXPIRED';
  expiresAt: string;
  totalAmountCents: number;
}
