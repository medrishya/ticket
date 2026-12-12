// src/bookings/bookings.module.ts
import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { MockPaymentService } from './mock-payment.service';

@Module({
  controllers: [BookingsController],
  providers: [BookingsService, MockPaymentService],
  exports: [BookingsService],
})
export class BookingsModule {}
