import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConcertDto } from './dto/create-concert.dto';
import { UpdateConcertDto } from './dto/update-concert.dto';
import { FindConcertsQueryDto } from './dto/find-concerts-query.dto';
import {} from '@nestjs/common';

const CONCERT_STATUSES = [
  'CANCELLED',
  'DRAFT',
  'PUBLISHED',
  'ON_SALE',
  'SOLD_OUT',
  'COMPLETED',
] as const;

export type ConcertStatus = (typeof CONCERT_STATUSES)[number];

function parseConcertStatus(rawStatus?: string): ConcertStatus | undefined {
  const trimmed = rawStatus?.trim().toUpperCase();
  if (!trimmed) {
    return undefined;
  }

  if ((CONCERT_STATUSES as readonly string[]).includes(trimmed)) {
    return trimmed as ConcertStatus;
  }

  throw new BadRequestException(
    `Invalid concert status "${rawStatus}". Allowed values: ${CONCERT_STATUSES.join(', ')}`,
  );
}

@Injectable()
export class ConcertsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateConcertDto) {
    return this.prisma.db.orm.public.Concert.create({
      name: dto.name,
      venue: dto.venue,
      startsAt: new Date(dto.startsAt),
      ...(dto.status ? { status: dto.status } : {}),
    });
  }

  async findAll(query: FindConcertsQueryDto = {}) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 10));
    const offset = (page - 1) * limit;
    const status = parseConcertStatus(query.status);

    const filteredQuery = status
      ? this.prisma.db.orm.public.Concert.where((c) => c.status.eq(status))
      : this.prisma.db.orm.public.Concert;

    const matchingConcerts = await filteredQuery
      .orderBy((c) => c.startsAt.asc())
      .all();

    const total = matchingConcerts.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const items = matchingConcerts.slice(offset, offset + limit);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        status: status ?? null,
      },
    };
  }

  async findOne(id: string) {
    const concert = await this.prisma.db.orm.public.Concert.where((c) =>
      c.id.eq(id),
    ).first();
    if (!concert) {
      throw new NotFoundException(`Concert ${id} not found`);
    }
    return concert;
  }

  async update(id: string, dto: UpdateConcertDto) {
    await this.findOne(id);

    return this.prisma.db.orm.public.Concert.where((c) => c.id.eq(id)).update({
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.venue !== undefined ? { venue: dto.venue } : {}),
      ...(dto.startsAt !== undefined
        ? { startsAt: new Date(dto.startsAt) }
        : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.db.orm.public.Concert.where((c) => c.id.eq(id)).delete();
    return { deleted: true, id };
  }

  async getAvailability(concertId: string) {
    const concert = await this.prisma.db.orm.public.Concert.where((c) =>
      c.id.eq(concertId),
    ).first();

    if (!concert) {
      throw new NotFoundException(`Concert ${concertId} not found`);
    }

    const tiers = await this.prisma.db.orm.public.TicketTier.where((t) =>
      t.concertId.eq(concertId),
    ).all();

    const tierAvailability = await Promise.all(
      tiers.map(async (tier) => {
        const inv = await this.prisma.db.orm.public.Inventory.where((i) =>
          i.ticketTierId.eq(tier.id),
        ).first();

        const totalQuantity = inv?.totalQuantity ?? 0;
        const reservedQuantity = inv?.reservedQuantity ?? 0;
        const soldQuantity = inv?.soldQuantity ?? 0;
        const availableQuantity = Math.max(
          0,
          totalQuantity - reservedQuantity - soldQuantity,
        );

        return {
          ticketTierId: tier.id,
          name: tier.name,
          priceCents: tier.priceCents,
          totalQuantity,
          reservedQuantity,
          soldQuantity,
          availableQuantity,
          isSoldOut: availableQuantity === 0,
        };
      }),
    );

    tierAvailability.sort(
      (a, b) => b.priceCents - a.priceCents || a.name.localeCompare(b.name),
    );

    const summary = tierAvailability.reduce(
      (acc, tier) => {
        acc.totalCapacity += tier.totalQuantity;
        acc.reservedQuantity += tier.reservedQuantity;
        acc.soldQuantity += tier.soldQuantity;
        acc.availableQuantity += tier.availableQuantity;
        return acc;
      },
      {
        totalCapacity: 0,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 0,
      },
    );

    const isSoldOut =
      summary.totalCapacity > 0 && summary.availableQuantity === 0;
    const canReserve =
      concert.status === 'ON_SALE' && summary.availableQuantity > 0;

    return {
      concertId: concert.id,
      concertName: concert.name,
      concertStatus: concert.status,
      startsAt:
        concert.startsAt instanceof Date
          ? concert.startsAt.toISOString()
          : concert.startsAt,
      asOf: new Date().toISOString(),
      summary: {
        ...summary,
        isSoldOut,
        canReserve,
      },
      tiers: tierAvailability,
    };
  }
}
