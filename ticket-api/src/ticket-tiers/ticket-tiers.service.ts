import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTicketTierDto } from './dto/create-ticket-tier.dto';
import { UpdateTicketTierDto } from './dto/update-ticket-tier.dto';

@Injectable()
export class TicketTiersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTicketTierDto) {
    const concert = await this.prisma.db.orm.public.Concert.where((c) =>
      c.id.eq(dto.concertId),
    ).first();

    if (!concert) {
      throw new NotFoundException(`Concert ${dto.concertId} not found`);
    }

    const tier = await this.prisma.db.orm.public.TicketTier.create({
      concertId: dto.concertId,
      name: dto.name,
      priceCents: dto.priceCents,
      totalQuantity: dto.totalQuantity,
    });

    await this.prisma.db.orm.public.Inventory.create({
      ticketTierId: tier.id,
      totalQuantity: dto.totalQuantity,
      reservedQuantity: 0,
      soldQuantity: 0,
      updatedAt: new Date(),
    });

    return tier;
  }

  async findAll(concertId?: string) {
    if (concertId) {
      return this.prisma.db.orm.public.TicketTier.where((t) =>
        t.concertId.eq(concertId),
      )
        .orderBy((t) => t.priceCents.desc())
        .all();
    }

    return this.prisma.db.orm.public.TicketTier.orderBy((t) =>
      t.priceCents.desc(),
    ).all();
  }

  async findOne(id: string) {
    const tier = await this.prisma.db.orm.public.TicketTier.where((t) =>
      t.id.eq(id),
    ).first();
    if (!tier) {
      throw new NotFoundException(`TicketTier ${id} not found`);
    }
    return tier;
  }

  async update(id: string, dto: UpdateTicketTierDto) {
    const existing = await this.findOne(id);

    if (dto.totalQuantity !== undefined) {
      const inv = await this.prisma.db.orm.public.Inventory.where((i) =>
        i.ticketTierId.eq(id),
      ).first();

      const minAllowed =
        (inv?.reservedQuantity ?? 0) + (inv?.soldQuantity ?? 0);
      if (dto.totalQuantity < minAllowed) {
        throw new BadRequestException(
          `totalQuantity (${dto.totalQuantity}) cannot be less than reserved + sold (${minAllowed})`,
        );
      }

      if (inv) {
        await this.prisma.db.orm.public.Inventory.where((i) =>
          i.ticketTierId.eq(id),
        ).update({
          totalQuantity: dto.totalQuantity,
          updatedAt: new Date(),
        });
      }
    }

    return this.prisma.db.orm.public.TicketTier.where((t) =>
      t.id.eq(id),
    ).update({
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.priceCents !== undefined ? { priceCents: dto.priceCents } : {}),
      ...(dto.totalQuantity !== undefined
        ? { totalQuantity: dto.totalQuantity }
        : { totalQuantity: existing.totalQuantity }),
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.db.orm.public.TicketTier.where((t) =>
      t.id.eq(id),
    ).delete();
    return { deleted: true, id };
  }
}
