// src/ticket-tiers/ticket-tiers.module.ts
import { Module } from '@nestjs/common';
import { TicketTiersController } from './ticket-tiers.controller';
import { TicketTiersService } from './ticket-tiers.service';

@Module({
  controllers: [TicketTiersController],
  providers: [TicketTiersService],
  exports: [TicketTiersService],
})
export class TicketTiersModule {}
