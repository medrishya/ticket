'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  getReservations,
  PaginatedReservationsResponse,
  ReservationSummary,
} from '@/lib/api';
import { formatCents, formatTierLabel } from '@/lib/format';

interface ReservationsPageProps {
  searchParams?:
    | Promise<{ page?: string; userId?: string }>
    | { page?: string; userId?: string };
}

const USER_ID_STORAGE_KEYS = ['ticket_app_user_id'];

function readStoredUserId(): string {
  if (typeof window === 'undefined') {
    return '';
  }

  for (const key of USER_ID_STORAGE_KEYS) {
    const raw = window.localStorage.getItem(key)?.trim();
    if (!raw) continue;

    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { id?: string; userId?: string };
        const nestedId = (parsed.id ?? parsed.userId ?? '').trim();
        if (nestedId) return nestedId;
      } catch {
        // Treat malformed JSON as a plain string
      }
    }

    return raw.replace(/^"|"$/g, '');
  }

  return '';
}

function getEffectiveStatus(reservation: ReservationSummary): string {
  if (
    reservation.status === 'PENDING' &&
    reservation.expiresAt &&
    new Date(reservation.expiresAt).getTime() <= Date.now()
  ) {
    return 'EXPIRED';
  }
  return reservation.status;
}

function getStatusBadgeClasses(status: string): string {
  switch (status) {
    case 'BOOKED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'PENDING':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'CANCELLED':
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
    case 'EXPIRED':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
  }
}

function buildPageHref(page: number, userId: string): string {
  const params = new URLSearchParams({ userId });
  if (page > 1) {
    params.set('page', String(page));
  }
  return `/reservations?${params.toString()}`;
}

function formatItemsSummary(reservation: ReservationSummary): string {
  if (!reservation.items || reservation.items.length === 0) {
    return 'No tier items listed';
  }

  return reservation.items
    .map((item) => {
      const rawTier =
        item.tierName ?? item.ticketTier?.name ?? item.ticketTierId ?? '';
      return `${formatTierLabel(rawTier)} × ${item.quantity}`;
    })
    .join(', ');
}

export default function ReservationsPage({
  searchParams,
}: ReservationsPageProps) {
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [userResolved, setUserResolved] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [data, setData] = useState<PaginatedReservationsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function syncParamsAndStorage() {
      const resolved =
        searchParams && 'then' in searchParams
          ? await searchParams
          : (searchParams ?? {});

      const urlParams =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search)
          : null;

      const rawPage = resolved.page ?? urlParams?.get('page') ?? '1';
      const parsedPage = Number(rawPage);
      const nextPage =
        Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

      const queryUserId =
        resolved.userId?.trim() || urlParams?.get('userId')?.trim() || '';
      const storedUserId = readStoredUserId();
      const nextUserId = queryUserId || storedUserId;

      if (!active) return;
      setCurrentPage(nextPage);
      setCurrentUserId(nextUserId);
      setUserResolved(true);
    }

    syncParamsAndStorage();

    const handleStorage = () => {
      if (!active) return;
      setCurrentUserId(readStoredUserId());
      setCurrentPage(1);
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', handleStorage);
    };
  }, [searchParams]);

  useEffect(() => {
    if (!userResolved) return;

    if (!currentUserId) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadReservations() {
      setLoading(true);
      setError(null);

      try {
        const res = await getReservations({
          page: currentPage,
          limit: process.env.NEXT_PUBLIC_LIMIT_SIZE,
          userId: currentUserId,
        });
        if (!cancelled) {
          setData(res);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load reservations',
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadReservations();
    return () => {
      cancelled = true;
    };
  }, [currentUserId, currentPage, userResolved]);

  if (!userResolved || loading) {
    return (
      <section className="mx-auto max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Reservations
          </h1>
          <p className="mt-1 text-zinc-600">
            All reservations and their current lifecycle status.
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center text-zinc-500">
          Loading reservations...
        </div>
      </section>
    );
  }

  if (!currentUserId) {
    return (
      <section className="mx-auto max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Reservations
          </h1>
          <p className="mt-1 text-zinc-600">
            All reservations and their current lifecycle status.
          </p>
        </div>

        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center text-zinc-600">
          No{' '}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-sm">
            userId
          </code>{' '}
          found in{' '}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-sm">
            localStorage
          </code>
          . Set a user ID in storage or pass{' '}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-sm">
            ?userId=your-user-id
          </code>{' '}
          to load reservations.
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="mx-auto max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Reservations
          </h1>
          <p className="mt-1 text-zinc-600">
            Showing reservations for{' '}
            <span className="font-mono text-sm font-medium text-zinc-800">
              {currentUserId}
            </span>
            .
          </p>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error}
        </div>
      </section>
    );
  }

  const reservations = data?.items ?? [];
  const meta = data?.meta ?? {
    page: currentPage,
    limit: process.env.NEXT_PUBLIC_LIMIT_SIZE,
    total: reservations.length,
    totalPages: reservations.length > 0 ? 1 : 0,
    hasNextPage: false,
    hasPreviousPage: currentPage > 1,
  };

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Reservations
          </h1>
          <p className="mt-1 text-zinc-600">
            Showing reservations for{' '}
            <span className="font-mono text-sm font-medium text-zinc-800">
              {currentUserId}
            </span>
            .
          </p>
        </div>

        {meta.total > 0 && (
          <p className="text-sm text-zinc-500">
            Page {meta.page} of {Math.max(1, meta.totalPages)} ({meta.total}{' '}
            total)
          </p>
        )}
      </div>

      {reservations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center text-zinc-500">
          No reservations found for this user.
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {reservations.map((reservation) => {
              const id = reservation.reservationId ?? reservation.id ?? '';
              const status = getEffectiveStatus(reservation);

              return (
                <Link
                  key={id}
                  href={`/reservations/${id}`}
                  className="group block rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                        Reservation ID
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-zinc-900 group-hover:text-indigo-600">
                        {id}
                      </p>
                    </div>

                    <span
                      className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(status)}`}
                    >
                      {status}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-zinc-700">
                    {formatItemsSummary(reservation)}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-sm">
                    <span className="text-zinc-500">
                      Expires:{' '}
                      <span className="font-medium text-zinc-700">
                        {reservation.expiresAt
                          ? new Date(reservation.expiresAt).toLocaleString()
                          : 'N/A'}
                      </span>
                    </span>

                    <span className="font-bold text-zinc-900">
                      {formatCents(reservation.totalAmountCents ?? 0)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          {meta.totalPages > 1 && (
            <nav
              aria-label="Reservations pagination"
              className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-6"
            >
              {meta.hasPreviousPage ? (
                <Link
                  href={buildPageHref(meta.page - 1, currentUserId)}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
                >
                  Previous
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-medium text-zinc-400">
                  Previous
                </span>
              )}

              <span className="text-sm font-medium text-zinc-700">
                Page {meta.page} of {meta.totalPages}
              </span>

              {meta.hasNextPage ? (
                <Link
                  href={buildPageHref(meta.page + 1, currentUserId)}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
                >
                  Next
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-medium text-zinc-400">
                  Next
                </span>
              )}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
