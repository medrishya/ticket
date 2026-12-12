import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { BookingsService } from './bookings.service';
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { FindUserBookingsDto } from './dto/find-user-bookings.dto';
import { InitiateBookingDto } from './dto/initiate-booking.dto';

@Controller()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('reservations/:id/book')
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

  @Get('bookings')
  findByUser(@Query() query: FindUserBookingsDto) {
    return this.bookingsService.findByUser(query);
  }

  @Get('bookings/:id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.bookingsService.findOne(id);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(200)
  async cancelBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelBookingDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.bookingsService.cancelBooking(
      id,
      dto,
      idempotencyKey,
    );
    res.status(result.status);
    return result.data;
  }
}
