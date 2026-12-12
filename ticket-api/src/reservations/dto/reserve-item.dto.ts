import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class ReserveItemDto {
  @IsUUID()
  ticketTierId: string;

  @IsInt()
  @Min(1)
  @Max(20)
  quantity: number;
}
