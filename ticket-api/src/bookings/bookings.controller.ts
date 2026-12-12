// src/bookings/bookings.controller.ts
import {
  Body,
  Controller,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { BookingsService } from './bookings.service';
import { InitiateBookingDto } from './dto/initiate-booking.dto';

@Controller('reservations')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post(':id/book')
  async initiateBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InitiateBookingDto,
    @Headers('idempotency-key') idempotencyKey: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.bookingsService.initiateBooking(
      id,
      dto,
      idempotencyKey,
    );
    res.status(result.status);
    return result.data;
  }
}
