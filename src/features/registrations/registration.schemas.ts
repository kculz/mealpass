import { z } from 'zod';

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Enter a valid calendar date.');

export const mealTypes = ['breakfast', 'lunch', 'dinner'] as const;
export type MealType = (typeof mealTypes)[number];

export const registrationSchema = z
  .object({
    participantId: z.number().int().positive().nullable(),
    fullName: z.string().trim().min(2, 'Enter the participant’s full name.'),
    phone: z.string().trim().max(40, 'Phone number is too long.'),
    email: z.union([z.literal(''), z.string().trim().email('Enter a valid email address.')]),
    organisation: z.string().trim().max(120, 'Organisation name is too long.'),
    packageId: z.number().int().positive('Select a meal package.'),
    paidMinorUnits: z.number().int().min(0, 'Initial payment cannot be negative.'),
    paymentMethod: z.string().trim().max(60, 'Payment method is too long.'),
    paymentReference: z.string().trim().max(120, 'Payment reference is too long.'),
    paymentNotes: z.string().trim().max(500, 'Payment notes are too long.'),
  })
  .refine((values) => values.paidMinorUnits === 0 || values.paymentMethod.length > 0, {
    path: ['paymentMethod'],
    message: 'Select or enter a payment method when recording a payment.',
  });

export type RegistrationInput = z.infer<typeof registrationSchema>;
