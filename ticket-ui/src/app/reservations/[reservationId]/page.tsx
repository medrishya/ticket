'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  bookReservation,
  cancelReservation,
  getReservationById,
  ReservationDetail,
} from '@/lib/api';
import { formatCents, formatTierLabel } from '@/lib/format';
import { useUser } from '@/context/UserContext';

type ActionType = 'book' | 'cancel' | null;

function ReservationDetailContent() {
  const params = useParams<{ reservationId: string }>();
  const router = useRouter();
  const { userId } = useUser();

  const reservationId = params?.reservationId ?? '';

  const [reservation, setReservation] = useState<ReservationDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<ActionType>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refreshReservation = useCallback(async () => {
    if (!reservationId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const data = await getReservationById(reservationId);
      setReservation(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load reservation',
      );
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => {
    void refreshReservation();
  }, [refreshReservation]);

  const runMutation = async (
    action: Exclude<ActionType, null>,
    fn: () => Promise<string>,
  ) => {
    if (!reservation) return;
    setActionLoading(action);
    setError(null);
    setMessage(null);

    try {
      const successMsg = await fn();
      setMessage(successMsg);
      await refreshReservation();
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : action === 'book'
            ? 'Booking failed'
            : 'Cancellation failed',
      );
    } finally {
      setActionLoading(null);
    }
  };

  const targetId =
    reservation?.reservationId ?? reservation?.id ?? reservationId;

  const handleBook = () =>
    runMutation('book', async () => {
      const data = await bookReservation({
        reservationId: targetId,
        userId: userId?.trim() || reservation!.userId,
      });
      return data.bookingId
        ? `Booking confirmed (ID: ${data.bookingId}).`
        : 'Reservation converted to booking.';
    });

  const handleCancel = () =>
    runMutation('cancel', async () => {
      await cancelReservation(targetId, {
        userId: userId?.trim() || reservation!.userId,
      });
      return 'Reservation cancelled and held tickets released.';
    });

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl p-6 text-sm text-zinc-600">
        Loading reservation details...
      </div>
    );
  }

  if (error && !reservation) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800"
        >
          Go Back
        </button>
      </div>
    );
  }

  if (!reservation) return null;

  const isPending = reservation.status === 'PENDING';
  const isExpired =
    Boolean(reservation.expiresAt) &&
    new Date(reservation.expiresAt).getTime() <= Date.now();
  const canMutate = isPending && !isExpired && actionLoading === null;
  const effectiveStatus =
    isExpired && isPending ? 'EXPIRED' : reservation.status;

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-6">
      <div className="flex items-center justify-between text-sm">
        <Link
          href="/reservations"
          className="font-medium text-zinc-600 transition hover:text-zinc-900"
        >
          ← Back to reservations
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {message}
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
              Reservation Details
            </p>
            <h1 className="mt-1 font-mono text-sm font-semibold text-zinc-900">
              {targetId}
            </h1>
          </div>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-800">
            {effectiveStatus}
          </span>
        </div>

        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-zinc-600">Hold expires at</dt>
            <dd className="font-medium text-zinc-900">
              {reservation.expiresAt
                ? new Date(reservation.expiresAt).toLocaleString()
                : 'N/A'}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-zinc-600">Total amount</dt>
            <dd className="text-base font-bold text-zinc-900">
              {formatCents(reservation.totalAmountCents)}
            </dd>
          </div>
        </dl>

        {reservation.items && reservation.items.length > 0 && (
          <div className="mt-5 border-t border-zinc-200 pt-4">
            <h2 className="text-sm font-semibold text-zinc-900">
              Reserved Tiers
            </h2>
            <ul className="mt-2 divide-y divide-zinc-100 text-sm">
              {reservation.items.map((item, idx) => {
                const rawTierName =
                  item.tierName ?? item.ticketTier?.name ?? item.ticketTierId;
                const displayName = formatTierLabel(rawTierName);
                const unitPrice =
                  item.unitPriceCents ?? item.ticketTier?.priceCents;

                return (
                  <li
                    key={`${item.ticketTierId}-${idx}`}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="font-medium text-zinc-800">
                      {displayName} × {item.quantity}
                    </span>
                    {typeof unitPrice === 'number' && (
                      <span className="text-zinc-600">
                        {formatCents(unitPrice * item.quantity)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={!canMutate}
            onClick={handleBook}
            className="flex-1 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            {actionLoading === 'book' ? 'Booking...' : 'Book Reservation'}
          </button>

          <button
            type="button"
            disabled={!canMutate}
            onClick={handleCancel}
            className="flex-1 rounded-lg border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {actionLoading === 'cancel'
              ? 'Cancelling...'
              : 'Cancel Reservation'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ReservationDetailFallback() {
  return (
    <div className="mx-auto max-w-2xl p-6 text-sm text-zinc-600">
      Loading reservation details...
    </div>
  );
}

export default function ReservationDetailPage() {
  return (
    <Suspense fallback={<ReservationDetailFallback />}>
      <ReservationDetailContent />
    </Suspense>
  );
}
