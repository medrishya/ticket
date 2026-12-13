import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { FindUserReservationsDto } from './dto/find-user-reservations.dto';

const RESERVATION_TTL_MINUTES = 10;

@Injectable()
export class ReservationsService {
  constructor(private readonly prisma: PrismaService) {}

  private hashRequest(scopedKey: string, dto: CreateReservationDto): string {
    const normalizedItems = [...dto.items]
      .sort((a, b) => a.ticketTierId.localeCompare(b.ticketTierId))
      .map((item) => ({
        ticketTierId: item.ticketTierId,
        quantity: item.quantity,
      }));

    return createHash('sha256')
      .update(
        JSON.stringify({
          scopedKey,
          userId: dto.userId,
          items: normalizedItems,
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

  async create(dto: CreateReservationDto, idempotencyKey: string) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const scopedKey = `${dto.userId}:${idempotencyKey.trim()}`;
    const requestHash = this.hashRequest(scopedKey, dto);

    // Sort items deterministically to prevent circular lock wait deadlocks
    const sortedItems = [...dto.items].sort((a, b) =>
      a.ticketTierId.localeCompare(b.ticketTierId),
    );

    // Reject duplicate ticketTierId entries within a single request
    const seenTiers = new Set<string>();
    for (const item of sortedItems) {
      if (seenTiers.has(item.ticketTierId)) {
        throw new BadRequestException(
          `Duplicate ticketTierId ${item.ticketTierId} in items; combine quantities into one entry`,
        );
      }
      seenTiers.add(item.ticketTierId);
    }

    return this.prisma.db.transaction(async (tx) => {
      // 1. Atomically claim the idempotency key
      const existingKey = await tx.orm.public.IdempotencyKey.where((k) =>
        k.key.eq(scopedKey),
      ).first();

      if (existingKey) {
        if (existingKey.requestHash !== requestHash) {
          throw new ConflictException(
            'Idempotency-Key was already used with a different request payload',
          );
        }

        if (existingKey.responseStatus > 0) {
          return {
            replayed: true,
            status: existingKey.responseStatus,
            data: existingKey.responseBody,
          };
        }

        throw new ConflictException(
          'Idempotency key is currently being processed',
        );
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
            'Idempotency key conflict or request already in progress',
          );
        }
        throw err;
      }

      // 2. Load and validate each ticket tier and parent concert sale status
      const tierMap = new Map<
        string,
        { id: string; priceCents: number; name: string; concertId: string }
      >();

      for (const item of sortedItems) {
        const tier = await tx.orm.public.TicketTier.where((t) =>
          t.id.eq(item.ticketTierId),
        ).first();

        if (!tier) {
          throw new NotFoundException(
            `TicketTier ${item.ticketTierId} not found`,
          );
        }

        const concert = await tx.orm.public.Concert.where((c) =>
          c.id.eq(tier.concertId),
        ).first();

        if (!concert || concert.status !== 'ON_SALE') {
          throw new BadRequestException(
            `Concert for tier ${tier.name} is not currently ON_SALE`,
          );
        }

        tierMap.set(item.ticketTierId, tier);
      }

      // 3. Lock each inventory row with FOR UPDATE and verify availability atomically
      for (const item of sortedItems) {
        const lockedRows = await tx.query(
          tx.sql.public.inventory
            .select(
              'id',
              'ticket_tier_id',
              'total_quantity',
              'reserved_quantity',
              'sold_quantity',
            )
            .where((f, fns) => fns.eq(f.ticket_tier_id, item.ticketTierId))
            .forUpdate()
            .build(),
        );

        const invRow = lockedRows[0];
        if (!invRow) {
          throw new NotFoundException(
            `Inventory not found for ticketTierId ${item.ticketTierId}`,
          );
        }

        const available =
          invRow.total_quantity -
          invRow.reserved_quantity -
          invRow.sold_quantity;

        if (available < item.quantity) {
          throw new ConflictException(
            `Not enough available tickets for tier ${item.ticketTierId} (${available} available)`,
          );
        }

        const nextReserved = invRow.reserved_quantity + item.quantity;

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

      // 4. Create the PENDING reservation and its line items
      const expiresAt = new Date(
        Date.now() + RESERVATION_TTL_MINUTES * 60 * 1000,
      );

      const reservation = await tx.orm.public.Reservation.create({
        userId: dto.userId,
        status: 'PENDING',
        expiresAt,
        createdAt: new Date(),
      });

      const createdItems = [];
      let totalAmountCents = 0;

      for (const item of sortedItems) {
        const tier = tierMap.get(item.ticketTierId)!;
        totalAmountCents += tier.priceCents * item.quantity;

        const createdItem = await tx.orm.public.ReservationItem.create({
          reservationId: reservation.id,
          ticketTierId: item.ticketTierId,
          quantity: item.quantity,
          unitPriceCents: tier.priceCents,
        });

        createdItems.push(createdItem);
      }

      const responsePayload = {
        id: reservation.id,
        userId: reservation.userId,
        status: reservation.status,
        expiresAt: reservation.expiresAt.toISOString(),
        createdAt: reservation.createdAt.toISOString(),
        totalAmountCents,
        items: createdItems,
      };

      // 5. Persist final response on the idempotency record before committing
      await tx.orm.public.IdempotencyKey.where((k) =>
        k.key.eq(scopedKey),
      ).update({
        responseStatus: 201,
        responseBody: responsePayload,
      });

      return {
        replayed: false,
        status: 201,
        data: responsePayload,
      };
    });
  }

  async findOne(id: string) {
    const reservation = await this.prisma.db.orm.public.Reservation.where((r) =>
      r.id.eq(id),
    ).first();

    if (!reservation) {
      throw new NotFoundException(`Reservation ${id} not found`);
    }

    const items = await this.prisma.db.orm.public.ReservationItem.where((i) =>
      i.reservationId.eq(id),
    ).all();

    const enrichedItems = await Promise.all(
      items.map(async (item) => {
        const tier = await this.prisma.db.orm.public.TicketTier.where((t) =>
          t.id.eq(item.ticketTierId),
        ).first();

        const unitPriceCents = tier?.priceCents ?? item.unitPriceCents ?? 0;
        const lineTotalCents = unitPriceCents * item.quantity;

        return {
          ...item,
          tierName: tier?.name,
          unitPriceCents,
          lineTotalCents,
          ticketTier: tier
            ? {
                id: tier.id,
                name: tier.name,
                concertId: tier.concertId,
                totalQuantity: tier.totalQuantity,
                priceCents: tier.priceCents,
              }
            : null,
        };
      }),
    );

    const totalAmountCents = enrichedItems.reduce(
      (sum, item) => sum + item.lineTotalCents,
      0,
    );

    return {
      ...reservation,
      totalAmountCents,
      items: enrichedItems,
    };
  }

  async cancel(id: string) {
    return this.prisma.db.transaction(async (tx) => {
      const lockedReservations = await tx.query(
        tx.sql.public.reservations
          .select('id', 'status')
          .where((f, fns) => fns.eq(f.id, id))
          .forUpdate()
          .build(),
      );

      const current = lockedReservations[0];
      if (!current) {
        throw new NotFoundException(`Reservation ${id} not found`);
      }

      if (current.status !== 'PENDING') {
        throw new ConflictException(
          `Cannot cancel reservation in ${current.status} state`,
        );
      }

      await tx.execute(
        tx.sql.public.reservations
          .update({ status: 'CANCELLED' })
          .where((f, fns) => fns.eq(f.id, id))
          .build(),
      );

      const items = await tx.orm.public.ReservationItem.where((i) =>
        i.reservationId.eq(id),
      ).all();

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

      return {
        id,
        status: 'CANCELLED',
        releasedItems: sortedItems.length,
      };
    });
  }

  async findByUser(query: FindUserReservationsDto) {
    const limit = Math.min(100, Math.max(1, query.limit ?? 10));
    const page =
      query.page !== undefined
        ? Math.max(1, query.page)
        : query.offset !== undefined
          ? Math.floor(Math.max(0, query.offset) / limit) + 1
          : 1;
    const offset = (page - 1) * limit;
    const userId = query.userId.trim();

    const matchingReservations =
      await this.prisma.db.orm.public.Reservation.where((r) =>
        r.userId.eq(userId),
      )
        .orderBy((r) => r.createdAt.desc())
        .all();

    const total = matchingReservations.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const pageReservations = matchingReservations.slice(offset, offset + limit);

    const items = await Promise.all(
      pageReservations.map(async (reservation) => {
        const reservationItems =
          await this.prisma.db.orm.public.ReservationItem.where((i) =>
            i.reservationId.eq(reservation.id),
          ).all();

        const enrichedItems = await Promise.all(
          reservationItems.map(async (item) => {
            const ticketTier = item.ticketTierId
              ? await this.prisma.db.orm.public.TicketTier.where((t) =>
                  t.id.eq(item.ticketTierId),
                ).first()
              : null;

            const lineTotalCents = item.unitPriceCents * item.quantity;

            return {
              ...item,
              tierName: ticketTier?.name ?? null,
              lineTotalCents,
              ticketTier: ticketTier ?? null,
            };
          }),
        );

        const concertId =
          enrichedItems.find((item) => item.ticketTier?.concertId)?.ticketTier
            ?.concertId ?? null;

        const concert = concertId
          ? await this.prisma.db.orm.public.Concert.where((c) =>
              c.id.eq(concertId),
            ).first()
          : null;

        const totalAmountCents = enrichedItems.reduce(
          (sum, item) => sum + item.lineTotalCents,
          0,
        );

        return {
          ...reservation,
          concertId,
          concert: concert ?? null,
          totalAmountCents,
          items: enrichedItems,
        };
      }),
    );

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        userId,
      },
    };
  }
}
