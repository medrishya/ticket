import { IsIn, IsOptional, IsUUID } from 'class-validator';

export class InitiateBookingDto {
  @IsUUID()
  userId: string;

  @IsOptional()
  @IsIn(['SUCCEEDED', 'FAILED'])
  simulateOutcome?: 'SUCCEEDED' | 'FAILED';
}
