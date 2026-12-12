import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReservationExpirationService {
  private readonly logger = new Logger(ReservationExpirationService.name);
  private readonly batchSize = 50;
  private isRunning = false;

  constructor(private readonly prisma: PrismaService) {}

  @Interval(15_000)
  async handleInterval(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    try {
      await this.drainExpiredReservations();
    } catch (err) {
      this.logger.error('Failed during scheduled reservation expiration', err);
    } finally {
      this.isRunning = false;
    }
  }

  async drainExpiredReservations(maxBatches = 10): Promise<number> {
    let totalExpired = 0;

    for (let batchIndex = 0; batchIndex < maxBatches; batchIndex++) {
      const expiredInBatch = await this.expireNextBatch();
      totalExpired += expiredInBatch;

      if (expiredInBatch < this.batchSize) {
        break;
      }
    }

    return totalExpired;
  }

  async expireNextBatch(): Promise<number> {
    return this.prisma.db.transaction(async (tx) => {
      const now = new Date();

      const expiredRows = await tx.query(
        tx.sql.public.reservations
          .select('id', 'expires_at')
          .where((f, fns) =>
            fns.and(fns.eq(f.status, 'PENDING'), fns.lte(f.expires_at, now)),
          )
          .orderBy((f) => f.expires_at, { direction: 'asc' })
          .limit(this.batchSize)
          .forUpdate({ skipLocked: true })
          .build(),
      );

      if (expiredRows.length === 0) {
        return 0;
      }

      const reservationIds = expiredRows.map((r) => r.id);

      // Sum released quantities per ticketTierId across the batch
      const releaseByTier = new Map<string, number>();

      for (const reservationId of reservationIds) {
        const items = await tx.orm.public.ReservationItem.where((i) =>
          i.reservationId.eq(reservationId),
        ).all();

        for (const item of items) {
          const current = releaseByTier.get(item.ticketTierId) ?? 0;
          releaseByTier.set(item.ticketTierId, current + item.quantity);
        }
      }

      // Lock inventory rows in deterministic ticketTierId order to prevent deadlocks
      const sortedTierIds = [...releaseByTier.keys()].sort((a, b) =>
        a.localeCompare(b),
      );

      for (const tierId of sortedTierIds) {
        const qtyToRelease = releaseByTier.get(tierId) ?? 0;
        if (qtyToRelease <= 0) {
          continue;
        }

        const invRows = await tx.query(
          tx.sql.public.inventory
            .select('id', 'reserved_quantity')
            .where((f, fns) => fns.eq(f.ticket_tier_id, tierId))
            .forUpdate()
            .build(),
        );

        const invRow = invRows[0];
        if (invRow) {
          const nextReserved = Math.max(
            0,
            invRow.reserved_quantity - qtyToRelease,
          );
          await tx.execute(
            tx.sql.public.inventory
              .update({
                reserved_quantity: nextReserved,
                updated_at: new Date(),
              })
              .where((f, fns) => fns.eq(f.id, invRow.id))
              .build(),
          );
        }
      }

      // Transition locked reservations to EXPIRED
      for (const reservationId of reservationIds) {
        await tx.execute(
          tx.sql.public.reservations
            .update({ status: 'EXPIRED' })
            .where((f, fns) =>
              fns.and(fns.eq(f.id, reservationId), fns.eq(f.status, 'PENDING')),
            )
            .build(),
        );
      }

      return reservationIds.length;
    });
  }
}
