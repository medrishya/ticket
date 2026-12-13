'use client';

import { useMemo, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ReservationResponse } from '@/types/ticketing';
import { useUser } from '@/context/UserContext';
import { createReservation } from '@/lib/api';
import { formatCents } from '@/lib/format';

export interface ConcertTicketTier {
  ticketTierId: string;
  name: string;
  priceCents: number;
  totalQuantity: number;
  reservedQuantity: number;
  soldQuantity: number;
  availableQuantity: number;
  isSoldOut: boolean;
}

interface TicketTierListProps {
  concertId: string;
  tiers: ConcertTicketTier[];
}

function getTierMaxSelectable(tier: ConcertTicketTier): number {
  if (tier.isSoldOut || tier.availableQuantity <= 0) {
    return 0;
  }
  return Math.min(tier.availableQuantity, 10);
}

function formatTierName(name: string): string {
  return name.replace(/_/g, ' ');
}

export function TicketTierList({ concertId, tiers }: TicketTierListProps) {
  const { userId } = useUser();
  const router = useRouter();

  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    Object.fromEntries(tiers.map((tier) => [tier.ticketTierId, 0])),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ReservationResponse | null>(
    null,
  );

  const adjustTierQuantity = (tier: ConcertTicketTier, delta: number) => {
    const maxAllowed = getTierMaxSelectable(tier);
    const key = tier.ticketTierId;

    setQuantities((prev) => {
      const current = Math.max(0, Math.min(maxAllowed, prev[key] ?? 0));
      const next = Math.max(0, Math.min(maxAllowed, current + delta));

      if (next === current) {
        return prev;
      }

      return {
        ...prev,
        [key]: next,
      };
    });
  };

  const { totalTickets, totalPriceCents, selectedItems } = useMemo(() => {
    let tickets = 0;
    let priceCents = 0;
    const items: Array<{ ticketTierId: string; quantity: number }> = [];

    for (const tier of tiers) {
      const maxAllowed = getTierMaxSelectable(tier);
      const qty = Math.max(
        0,
        Math.min(maxAllowed, quantities[tier.ticketTierId] ?? 0),
      );

      if (qty > 0) {
        tickets += qty;
        priceCents += qty * tier.priceCents;
        items.push({
          ticketTierId: tier.ticketTierId,
          quantity: qty,
        });
      }
    }

    return {
      totalTickets: tickets,
      totalPriceCents: priceCents,
      selectedItems: items,
    };
  }, [tiers, quantities]);

  const handleReserveAll = async () => {
    if (!userId.trim()) {
      setError('A valid User ID is required before reserving.');
      return;
    }

    if (selectedItems.length === 0) {
      setError('Select at least one ticket before reserving.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setConfirmation(null);

    try {
      const idempotencyKey = crypto.randomUUID();

      const result = await createReservation(
        {
          userId: userId.trim(),
          items: selectedItems,
        },
        idempotencyKey,
      );

      setConfirmation(result);
      setQuantities(
        Object.fromEntries(tiers.map((tier) => [tier.ticketTierId, 0])),
      );
      router.refresh();
      router.push(`/reservations/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reservation failed');
    } finally {
      setSubmitting(false);
    }
  };
  useEffect(() => {
    if (!confirmation) return;

    const timeoutId = window.setTimeout(() => {
      setConfirmation(null);
    }, 5_000);

    return () => window.clearTimeout(timeoutId);
  }, [confirmation]);

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {confirmation && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">
            Reservation Created ({confirmation.status})
          </p>
          <p className="mt-0.5 text-xs text-emerald-700">
            Held until {new Date(confirmation.expiresAt).toLocaleTimeString()}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-6 py-4">
          <h2 className="text-lg font-bold text-zinc-900">
            Select your tickets
          </h2>
        </div>

        <div className="divide-y divide-zinc-200">
          {tiers.map((tier) => {
            const maxSelectable = getTierMaxSelectable(tier);
            const qty = Math.max(
              0,
              Math.min(maxSelectable, quantities[tier.ticketTierId] ?? 0),
            );
            const soldOut = tier.isSoldOut || tier.availableQuantity <= 0;

            return (
              <div
                key={tier.ticketTierId}
                className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
              >
                <div>
                  <h3 className="text-lg font-bold text-zinc-900">
                    {formatTierName(tier.name)}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-zinc-600">
                    {formatCents(tier.priceCents)} · {tier.availableQuantity}{' '}
                    available
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease ${tier.name} quantity`}
                    disabled={submitting || soldOut || qty <= 0}
                    onClick={() => adjustTierQuantity(tier, -1)}
                    className="h-9 w-9 rounded-lg border border-zinc-300 bg-white text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    -
                  </button>

                  <span
                    aria-label={`${tier.name} quantity`}
                    className="min-w-8 text-center text-sm font-semibold text-zinc-900"
                  >
                    {qty}
                  </span>

                  <button
                    type="button"
                    aria-label={`Increase ${tier.name} quantity`}
                    disabled={submitting || soldOut || qty >= maxSelectable}
                    onClick={() => adjustTierQuantity(tier, 1)}
                    className="h-9 w-9 rounded-lg border border-zinc-300 bg-white text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-zinc-200 bg-zinc-50 px-6 py-4">
          <div className="flex items-center justify-between text-sm text-zinc-700">
            <span>Total tickets</span>
            <span className="font-semibold text-zinc-900">{totalTickets}</span>
          </div>

          <div className="mt-2 flex items-center justify-between text-sm text-zinc-700">
            <span>Total price</span>
            <span className="text-base font-bold text-zinc-900">
              {formatCents(totalPriceCents)}
            </span>
          </div>

          <button
            type="button"
            disabled={submitting || totalTickets === 0}
            onClick={handleReserveAll}
            className="mt-4 w-full rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            {submitting ? 'Reserving...' : 'Reserve Tickets'}
          </button>
        </div>
      </div>
    </div>
  );
}
