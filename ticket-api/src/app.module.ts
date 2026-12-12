// src/app.module.ts
import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { ScheduleModule } from '@nestjs/schedule';
import { ConcertsModule } from './concerts/concerts.module';
import { TicketTiersModule } from './ticket-tiers/ticket-tiers.module';
import { ReservationsModule } from './reservations/reservations.module';
import { BookingsModule } from './bookings/bookings.module';

@Module({
  imports: [
    PrismaModule,
    ScheduleModule.forRoot(),
    ConcertsModule,
    TicketTiersModule,
    ReservationsModule,
    BookingsModule,
  ],
})
export class AppModule {}
