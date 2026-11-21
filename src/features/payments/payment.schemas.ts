import { z } from 'zod';

export const paymentSchema = z.object({
  amountMinorUnits: z.number().int().positive('Enter a payment amount greater than zero.'),
  method: z.string().trim().min(2, 'Enter a payment method.').max(60),
  reference: z.string().trim().max(120, 'Payment reference is too long.'),
  notes: z.string().trim().max(500, 'Payment notes are too long.'),
});

export type PaymentInput = z.infer<typeof paymentSchema>;
