// src/app.module.ts
import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { ConcertsModule } from './concerts/concerts.module';
import { TicketTiersModule } from './ticket-tiers/ticket-tiers.module';
import { ReservationsModule } from './reservations/reservations.module';
import { BookingsModule } from './bookings/bookings.module';

@Module({
  imports: [
    PrismaModule,
    ConcertsModule,
    TicketTiersModule,
    ReservationsModule,
    BookingsModule,
  ],
})
export class AppModule {}
