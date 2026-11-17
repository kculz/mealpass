import { z } from 'zod';

import { mealTypes } from '@/src/features/registrations/registration.schemas';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid calendar date.');

const servingTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time, HH:MM.');

export const conferenceSettingsSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a conference name.').max(120),
    venue: z.string().trim().min(2, 'Enter a venue.').max(160),
    startDate: dateSchema,
    endDate: dateSchema,
    allowPartialPayment: z.boolean(),
    meals: z
      .array(
        z.object({
          mealType: z.enum(mealTypes),
          servingTime: servingTimeSchema,
        }),
      )
      .min(1, 'Enable at least one meal.'),
  })
  .refine((values) => values.startDate <= values.endDate, {
    path: ['endDate'],
    message: 'The conference end date must be on or after the start date.',
  })
  .refine((values) => new Set(values.meals.map((meal) => meal.mealType)).size === values.meals.length, {
    path: ['meals'],
    message: 'Select each meal only once.',
  });

export type ConferenceSettingsInput = z.infer<typeof conferenceSettingsSchema>;
