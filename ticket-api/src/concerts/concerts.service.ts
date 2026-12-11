import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConcertDto } from './dto/create-concert.dto';
import { UpdateConcertDto } from './dto/update-concert.dto';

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

  async findAll() {
    return this.prisma.db.orm.public.Concert.orderBy((c) =>
      c.startsAt.asc(),
    ).all();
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
}
