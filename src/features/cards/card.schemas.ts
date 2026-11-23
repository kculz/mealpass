import { z } from 'zod';

export const cardQrPayloadSchema = z
  .object({
    v: z.literal(1),
    cardId: z.string().uuid(),
  })
  .strict();

export type CardQrPayload = z.infer<typeof cardQrPayloadSchema>;
