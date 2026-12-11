// src/ticket-tiers/dto/create-ticket-tier.dto.ts
import { IsEnum, IsInt, IsUUID, Min } from 'class-validator';

export enum TicketTierName {
  VIP = 'VIP',
  FRONT_ROW = 'FRONT_ROW',
  GA = 'GA',
}

export class CreateTicketTierDto {
  @IsUUID()
  concertId: string;

  @IsEnum(TicketTierName)
  name: TicketTierName;

  @IsInt()
  @Min(0)
  priceCents: number;

  @IsInt()
  @Min(0)
  totalQuantity: number;
}
