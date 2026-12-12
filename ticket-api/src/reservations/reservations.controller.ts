import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Query,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { ReservationsService } from './reservations.service';
import { FindUserReservationsDto } from './dto/find-user-reservations.dto';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Post()
  async create(
    @Body() dto: CreateReservationDto,
    @Headers('idempotency-key') idempotencyKey: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.reservationsService.create(dto, idempotencyKey);
    res.status(result.status);
    return result.data;
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservationsService.findOne(id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservationsService.cancel(id);
  }

  @Get()
  findByUser(@Query() query: FindUserReservationsDto) {
    return this.reservationsService.findByUser(query);
  }
}
