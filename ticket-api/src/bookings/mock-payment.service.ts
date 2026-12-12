import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';

export type SimulatedPaymentOutcome = 'SUCCEEDED' | 'FAILED';

export interface MockPaymentResult {
  succeeded: boolean;
  transactionReference: string;
  failureReason?: string;
}

@Injectable()
export class MockPaymentService {
  async charge(params: {
    reservationId: string;
    userId: string;
    amountCents: number;
    idempotencyKey: string;
    simulateOutcome?: SimulatedPaymentOutcome;
  }): Promise<MockPaymentResult> {
    // Simulate realistic gateway processing delay (80ms - 250ms)
    const delayMs = 80 + Math.floor(Math.random() * 170);
    await new Promise((resolve) => setTimeout(resolve, delayMs));

    const transactionReference = `pay_${Date.now()}_${randomBytes(4).toString('hex')}`;

    const willSucceed =
      params.simulateOutcome !== undefined
        ? params.simulateOutcome === 'SUCCEEDED'
        : Math.random() >= 0.25;

    if (willSucceed) {
      return {
        succeeded: true,
        transactionReference,
      };
    }

    const reasons = [
      'CARD_DECLINED',
      'INSUFFICIENT_FUNDS',
      'ISSUER_TIMEOUT',
      'PAYMENT_GATEWAY_ERROR',
    ];
    const failureReason = reasons[Math.floor(Math.random() * reasons.length)];

    return {
      succeeded: false,
      transactionReference,
      failureReason,
    };
  }
}
