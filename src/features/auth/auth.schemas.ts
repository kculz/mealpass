import { z } from 'zod';

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Enter a valid calendar date.');

export const initialSetupSchema = z
  .object({
    churchName: z.string().trim().min(2, 'Enter a church or conference name.'),
    adminName: z.string().trim().min(2, 'Enter the administrator’s name.'),
    email: z.string().trim().email('Enter a valid email address.'),
    password: z.string().min(4, 'Use a password with at least 4 characters.'),
    venue: z.string().trim().min(2, 'Enter the conference venue.'),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
  })
  .refine((values) => values.startDate <= values.endDate, {
    path: ['endDate'],
    message: 'The end date must be on or after the start date.',
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export const attendantAccountSchema = z.object({
  displayName: z.string().trim().min(2, 'Enter the attendant’s name.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(4, 'Use a password with at least 4 characters.'),
});

export type InitialSetupInput = z.infer<typeof initialSetupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AttendantAccountInput = z.infer<typeof attendantAccountSchema>;
