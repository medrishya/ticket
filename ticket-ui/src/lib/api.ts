import type {
  Concert,
  ReservationRequest,
  ReservationResponse,
} from '@/types/ticketing';

export type ConcertStatus =
  | 'CANCELLED'
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ON_SALE'
  | 'SOLD_OUT'
  | 'COMPLETED';

export type ReservationStatus =
  | 'PENDING'
  | 'BOOKED'
  | 'CONFIRMED'
  | 'PAYMENT_FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | string;

export interface ConcertTierSummary {
  ticketTierId?: string;
  id?: string;
  name: string;
  priceCents: number;
  availableQuantity: number;
}

export interface ConcertSummary {
  id: string;
  name: string;
  startsAt: string;
  status: ConcertStatus | string;
  venue: string;
  tiers?: ConcertTierSummary[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  status?: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export type ConcertsPaginationMeta = PaginationMeta;
export type PaginatedConcertsResponse = PaginatedResponse<ConcertSummary>;
export type ReservationsPaginationMeta = PaginationMeta;
export type PaginatedReservationsResponse =
  PaginatedResponse<ReservationSummary>;

export interface ReservationItemDetail {
  ticketTierId: string;
  tierName?: string;
  quantity: number;
  unitPriceCents?: number;
  lineTotalCents?: number;
  ticketTier?: {
    id: string;
    name: string;
    concertId: string;
    totalQuantity: number;
    priceCents: number;
  } | null;
}

export interface ReservationDetail {
  reservationId: string;
  concertId?: string;
  userId?: string;
  status: ReservationStatus;
  totalAmountCents: number;
  expiresAt: string;
  items?: ReservationItemDetail[];
}

export interface ReservationSummary {
  id?: string;
  reservationId?: string;
  concertId?: string;
  userId?: string;
  status: ReservationStatus;
  totalAmountCents: number;
  expiresAt: string;
  createdAt?: string;
  items?: ReservationItemDetail[];
}

export interface BookingResponse {
  bookingId?: string;
  status?: string;
  message?: string;
  booking?: {
    id: string;
    bookingReference: string;
    reservationId: string;
    status: string;
    totalAmountCents: number;
    createdAt: string;
  };
  payment?: {
    id: string;
    status: string;
    amountCents: number;
    transactionReference: string;
    failureReason?: string | null;
  };
}

function getApiBase(): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
  return base.replace(/\/+$/, '');
}

function buildHeaders(idempotencyKey?: string, hasBody = false): HeadersInit {
  const headers: Record<string, string> = {};

  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  if (process.env.NEXT_PUBLIC_API_KEY) {
    headers['x-api-key'] = process.env.NEXT_PUBLIC_API_KEY;
  }
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  return headers;
}

async function parseErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  const body = await res.json().catch(() => null);
  if (body && typeof body.message === 'string' && body.message.trim()) {
    return Array.isArray(body.message) ? body.message.join(', ') : body.message;
  }
  return `${fallback} (${res.status})`;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  idempotencyKey?: string;
  fallbackError: string;
  allowEmptyJson?: boolean;
}

async function apiRequest<T>(
  path: string,
  {
    method = 'GET',
    body,
    idempotencyKey,
    fallbackError,
    allowEmptyJson = false,
  }: RequestOptions,
): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    method,
    headers: buildHeaders(idempotencyKey, body !== undefined),
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, fallbackError));
  }

  if (allowEmptyJson) {
    return (await res.json().catch(() => ({}))) as T;
  }

  return res.json() as Promise<T>;
}

function normalizePaginationParams(
  params?: { page?: number; limit?: number },
  defaultLimit = 10,
) {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(100, Math.max(1, params?.limit ?? defaultLimit));
  return { page, limit };
}

function normalizePaginated<T>(
  raw: PaginatedResponse<T> | T[],
  page: number,
  limit: number,
  status?: string | null,
): PaginatedResponse<T> {
  if (Array.isArray(raw)) {
    const total = raw.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    return {
      items: raw,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        ...(status !== undefined ? { status } : {}),
      },
    };
  }

  const items = raw.items ?? [];
  return {
    items,
    meta: raw.meta ?? {
      page,
      limit,
      total: items.length,
      totalPages: items.length ? 1 : 0,
      hasNextPage: false,
      hasPreviousPage: page > 1,
      ...(status !== undefined ? { status } : {}),
    },
  };
}

export async function getConcerts(params?: {
  status?: ConcertStatus | string;
  page?: number;
  limit?: number;
}): Promise<PaginatedConcertsResponse> {
  const { page, limit } = normalizePaginationParams(params, 6);
  const status = params?.status ?? 'ON_SALE';

  const query = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });

  const raw = await apiRequest<PaginatedConcertsResponse | ConcertSummary[]>(
    `/concerts?${query.toString()}`,
    { fallbackError: 'Failed to load concerts' },
  );

  return normalizePaginated(raw, page, limit, status);
}

export function getConcertById(id: string): Promise<Concert> {
  return apiRequest<Concert>(`/concerts/${id}/availability`, {
    fallbackError: 'Failed to fetch concert details',
  });
}

export function createReservation(
  payload: ReservationRequest,
  idempotencyKey: string,
): Promise<ReservationResponse> {
  return apiRequest<ReservationResponse>('/reservations', {
    method: 'POST',
    body: payload,
    idempotencyKey,
    fallbackError: 'Unable to reserve tickets',
  });
}

export function getReservationById(
  reservationId: string,
): Promise<ReservationDetail> {
  return apiRequest<ReservationDetail>(`/reservations/${reservationId}`, {
    fallbackError: 'Failed to load reservation',
  });
}

export function bookReservation(payload: {
  reservationId: string;
  userId?: string;
  simulateOutcome?: 'SUCCESS' | 'FAILURE';
}): Promise<BookingResponse> {
  return apiRequest<BookingResponse>('/bookings', {
    method: 'POST',
    body: payload,
    idempotencyKey: crypto.randomUUID(),
    fallbackError: 'Booking failed',
    allowEmptyJson: true,
  });
}

export async function cancelReservation(
  reservationId: string,
  payload: { userId?: string } = {},
): Promise<void> {
  await apiRequest<unknown>(`/reservations/${reservationId}/cancel`, {
    method: 'POST',
    body: payload,
    idempotencyKey: crypto.randomUUID(),
    fallbackError: 'Cancellation failed',
    allowEmptyJson: true,
  });
}

export async function getReservations(params?: {
  page?: number;
  limit?: number;
  userId?: string;
}): Promise<PaginatedReservationsResponse> {
  const { page, limit } = normalizePaginationParams(params, 10);
  const trimmedUserId = params?.userId?.trim();

  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (trimmedUserId) {
    query.set('userId', trimmedUserId);
  }

  const raw = await apiRequest<
    PaginatedReservationsResponse | ReservationSummary[]
  >(`/reservations?${query.toString()}`, {
    fallbackError: 'Failed to load reservations',
  });

  return normalizePaginated(raw, page, limit);
}
