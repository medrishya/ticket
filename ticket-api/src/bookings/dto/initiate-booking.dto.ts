import { IsIn, IsOptional, IsUUID } from 'class-validator';
import type { SimulatedPaymentOutcome } from '../mock-payment.service';

export class InitiateBookingDto {
  @IsUUID()
  reservationId!: string;

  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsIn(['SUCCESS', 'FAILED'])
  simulateOutcome?: SimulatedPaymentOutcome;
}
