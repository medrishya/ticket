// src/ticket-tiers/dto/update-ticket-tier.dto.ts
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { TicketTierName } from './create-ticket-tier.dto';

export class UpdateTicketTierDto {
  @IsOptional()
  @IsEnum(TicketTierName)
  name?: TicketTierName;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceCents?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  totalQuantity?: number;
}
