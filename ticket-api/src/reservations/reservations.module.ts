// src/reservations/reservations.module.ts
import { Module } from '@nestjs/common';
import { ReservationsController } from './reservations.controller';
import { ReservationExpirationService } from './reservation-expiration.service';
import { ReservationsService } from './reservations.service';

@Module({
  controllers: [ReservationsController],
  providers: [ReservationsService, ReservationExpirationService],
  exports: [ReservationsService, ReservationExpirationService],
})
export class ReservationsModule {}
