import { z } from 'zod';

import { mealTypes } from '@/src/features/registrations/registration.schemas';

const mealDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Enter a valid meal date.');

export const verificationInputSchema = z
  .object({
    cardId: z.string().uuid(),
    meal: z.enum(mealTypes),
    mealDate: mealDateSchema,
    attendantId: z.number().int().positive(),
  })
  .strict();

export type VerificationInput = z.infer<typeof verificationInputSchema>;
