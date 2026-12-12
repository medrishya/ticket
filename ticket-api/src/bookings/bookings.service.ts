import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { InitiateBookingDto } from './dto/initiate-booking.dto';
import { MockPaymentService } from './mock-payment.service';

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mockPayment: MockPaymentService,
  ) {}

  private hashBookingRequest(
    scopedKey: string,
    reservationId: string,
    dto: InitiateBookingDto,
  ): string {
    return createHash('sha256')
      .update(
        JSON.stringify({
          action: 'INITIATE_BOOKING',
          scopedKey,
          reservationId,
          userId: dto.userId,
        }),
      )
      .digest('hex');
  }

  private isUniqueViolation(err: unknown): boolean {
    if (!err || typeof err !== 'object') {
      return false;
    }
    const record = err as {
      code?: string;
      message?: string;
      cause?: { code?: string; message?: string };
    };
    const code = record.code ?? record.cause?.code;
    const msg = `${record.message ?? ''} ${record.cause?.message ?? ''}`;
    return (
      code === '23505' ||
      msg.includes('unique') ||
      msg.includes('duplicate key')
    );
  }

  private async releaseReservedInventory(
    tx: Parameters<Parameters<PrismaService['db']['transaction']>[0]>[0],
    items: Array<{ ticketTierId: string; quantity: number }>,
  ) {
    const sortedItems = [...items].sort((a, b) =>
      a.ticketTierId.localeCompare(b.ticketTierId),
    );

    for (const item of sortedItems) {
      const invRows = await tx.query(
        tx.sql.public.inventory
          .select('id', 'reserved_quantity')
          .where((f, fns) => fns.eq(f.ticket_tier_id, item.ticketTierId))
          .forUpdate()
          .build(),
      );

      const invRow = invRows[0];
      if (invRow) {
        const nextReserved = Math.max(
          0,
          invRow.reserved_quantity - item.quantity,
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
  }

  async initiateBooking(
    reservationId: string,
    dto: InitiateBookingDto,
    idempotencyKey: string,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const cleanKey = idempotencyKey.trim();
    const scopedKey = `${dto.userId}:book:${reservationId}:${cleanKey}`;
    const requestHash = this.hashBookingRequest(scopedKey, reservationId, dto);

    // Phase 1: Claim idempotency key, validate reservation eligibility, and compute total
    const prepared = await this.prisma.db.transaction(async (tx) => {
      const existingKey = await tx.orm.public.IdempotencyKey.where((k) =>
        k.key.eq(scopedKey),
      ).first();

      if (existingKey) {
        if (existingKey.requestHash !== requestHash) {
          throw new ConflictException(
            'Idempotency-Key was already used with a different booking payload',
          );
        }

        if (existingKey.responseStatus > 0) {
          return {
            alreadyCompleted: true as const,
            status: existingKey.responseStatus,
            data: existingKey.responseBody,
          };
        }

        throw new ConflictException('Booking request is currently in progress');
      }

      try {
        await tx.orm.public.IdempotencyKey.create({
          id: randomUUID(),
          key: scopedKey,
          requestHash,
          responseStatus: 0,
          responseBody: {},
          createdAt: new Date(),
        });
      } catch (err) {
        if (this.isUniqueViolation(err)) {
          throw new ConflictException(
            'Booking request conflict or already in progress',
          );
        }
        throw err;
      }

      const lockedRows = await tx.query(
        tx.sql.public.reservations
          .select('id', 'user_id', 'status', 'expires_at')
          .where((f, fns) => fns.eq(f.id, reservationId))
          .forUpdate()
          .build(),
      );

      const resRow = lockedRows[0];
      if (!resRow) {
        throw new NotFoundException(`Reservation ${reservationId} not found`);
      }

      if (resRow.user_id !== dto.userId) {
        throw new ForbiddenException(
          'You can only initiate a booking for your own reservation',
        );
      }

      const items = await tx.orm.public.ReservationItem.where((i) =>
        i.reservationId.eq(reservationId),
      ).all();

      if (items.length === 0) {
        throw new BadRequestException('Reservation has no line items');
      }

      const now = new Date();
      if (resRow.status === 'PENDING' && new Date(resRow.expires_at) <= now) {
        await tx.execute(
          tx.sql.public.reservations
            .update({ status: 'EXPIRED' })
            .where((f, fns) => fns.eq(f.id, reservationId))
            .build(),
        );
        await this.releaseReservedInventory(tx, items);

        const expiredPayload = {
          reservationId,
          status: 'EXPIRED',
          message: 'Reservation expired before payment could be completed',
        };

        await tx.orm.public.IdempotencyKey.where((k) =>
          k.key.eq(scopedKey),
        ).update({
          responseStatus: 409,
          responseBody: expiredPayload,
        });

        return {
          alreadyCompleted: true as const,
          status: 409,
          data: expiredPayload,
        };
      }

      if (resRow.status !== 'PENDING') {
        throw new ConflictException(
          `Cannot book reservation in ${resRow.status} state`,
        );
      }

      const amountCents = items.reduce(
        (sum, item) => sum + item.unitPriceCents * item.quantity,
        0,
      );

      return {
        alreadyCompleted: false as const,
        amountCents,
        items,
      };
    });

    if (prepared.alreadyCompleted) {
      return {
        replayed: true,
        status: prepared.status,
        data: prepared.data,
      };
    }

    // Phase 2: Call mock payment gateway outside database locks
    const paymentResult = await this.mockPayment.charge({
      reservationId,
      userId: dto.userId,
      amountCents: prepared.amountCents,
      idempotencyKey: scopedKey,
      simulateOutcome: dto.simulateOutcome,
    });

    // Phase 3: Finalize booking or record payment failure inside a transaction
    return this.prisma.db.transaction(async (tx) => {
      const lockedRows = await tx.query(
        tx.sql.public.reservations
          .select('id', 'status')
          .where((f, fns) => fns.eq(f.id, reservationId))
          .forUpdate()
          .build(),
      );

      const resRow = lockedRows[0];
      if (!resRow || resRow.status !== 'PENDING') {
        throw new ConflictException(
          `Reservation ${reservationId} is no longer PENDING`,
        );
      }

      if (!paymentResult.succeeded) {
        const failedPayment = await tx.orm.public.Payment.create({
          id: randomUUID(),
          reservationId,
          status: 'FAILED',
          amountCents: prepared.amountCents,
          transactionReference: paymentResult.transactionReference,
          createdAt: new Date(),
        });

        await tx.execute(
          tx.sql.public.reservations
            .update({ status: 'PAYMENT_FAILED' })
            .where((f, fns) => fns.eq(f.id, reservationId))
            .build(),
        );

        await this.releaseReservedInventory(tx, prepared.items);

        const failurePayload = {
          reservationId,
          reservationStatus: 'PAYMENT_FAILED',
          payment: {
            id: failedPayment.id,
            status: failedPayment.status,
            amountCents: failedPayment.amountCents,
            transactionReference: failedPayment.transactionReference,
            failureReason: paymentResult.failureReason ?? null,
          },
          message: 'Payment failed; reserved tickets have been released',
        };

        await tx.orm.public.IdempotencyKey.where((k) =>
          k.key.eq(scopedKey),
        ).update({
          responseStatus: 402,
          responseBody: failurePayload,
        });

        return {
          replayed: false,
          status: 402,
          data: failurePayload,
        };
      }

      // Move reserved_quantity -> sold_quantity in deterministic tier order
      const sortedItems = [...prepared.items].sort((a, b) =>
        a.ticketTierId.localeCompare(b.ticketTierId),
      );

      for (const item of sortedItems) {
        const invRows = await tx.query(
          tx.sql.public.inventory
            .select('id', 'reserved_quantity', 'sold_quantity')
            .where((f, fns) => fns.eq(f.ticket_tier_id, item.ticketTierId))
            .forUpdate()
            .build(),
        );

        const invRow = invRows[0];
        if (!invRow || invRow.reserved_quantity < item.quantity) {
          throw new ConflictException(
            `Insufficient reserved inventory for tier ${item.ticketTierId}`,
          );
        }

        await tx.execute(
          tx.sql.public.inventory
            .update({
              reserved_quantity: invRow.reserved_quantity - item.quantity,
              sold_quantity: invRow.sold_quantity + item.quantity,
              updated_at: new Date(),
            })
            .where((f, fns) => fns.eq(f.id, invRow.id))
            .build(),
        );
      }

      const succeededPayment = await tx.orm.public.Payment.create({
        id: randomUUID(),
        reservationId,
        status: 'SUCCEEDED',
        amountCents: prepared.amountCents,
        transactionReference: paymentResult.transactionReference,
        createdAt: new Date(),
      });

      const bookingReference = `BK-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;

      const booking = await tx.orm.public.Booking.create({
        id: randomUUID(),
        reservationId,
        bookingReference,
        status: 'CONFIRMED',
        totalAmountCents: prepared.amountCents,
        createdAt: new Date(),
      });

      await tx.execute(
        tx.sql.public.reservations
          .update({ status: 'CONFIRMED' })
          .where((f, fns) => fns.eq(f.id, reservationId))
          .build(),
      );

      const successPayload = {
        booking: {
          id: booking.id,
          bookingReference: booking.bookingReference,
          reservationId: booking.reservationId,
          status: booking.status,
          totalAmountCents: booking.totalAmountCents,
          createdAt: booking.createdAt.toISOString(),
        },
        payment: {
          id: succeededPayment.id,
          status: succeededPayment.status,
          amountCents: succeededPayment.amountCents,
          transactionReference: succeededPayment.transactionReference,
        },
      };

      await tx.orm.public.IdempotencyKey.where((k) =>
        k.key.eq(scopedKey),
      ).update({
        responseStatus: 201,
        responseBody: successPayload,
      });

      return {
        replayed: false,
        status: 201,
        data: successPayload,
      };
    });
  }
}
