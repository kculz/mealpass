import { z } from 'zod';

import { mealTypes } from '@/src/features/registrations/registration.schemas';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid calendar date.');

export const packageSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a package name.').max(80),
    dates: z.array(dateSchema).min(1, 'Select at least one package date.'),
    meals: z.array(z.enum(mealTypes)).min(1, 'Select at least one meal.'),
    priceMinorUnits: z.number().int().min(0, 'Package price cannot be negative.'),
  })
  .refine((values) => new Set(values.dates).size === values.dates.length, {
    path: ['dates'],
    message: 'Select each package date only once.',
  })
  .refine((values) => new Set(values.meals).size === values.meals.length, {
    path: ['meals'],
    message: 'Select each meal only once.',
  });

export type PackageInput = z.infer<typeof packageSchema>;
