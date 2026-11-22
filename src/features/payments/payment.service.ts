import { getDatabase } from '@/src/database/connection';
import { requireAdministrator } from '@/src/features/auth/auth.service';
import { paymentSchema, type PaymentInput } from './payment.schemas';

export type PaymentOverviewItem = {
  registrationId: number;
  participantName: string;
  registrationNumber: string;
  packageName: string;
  paymentStatus: 'pending' | 'partial' | 'paid' | 'waived';
  priceMinorUnits: number;
  paidMinorUnits: number;
  balanceMinorUnits: number;
};

function firstValidationMessage(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? 'Please check the payment details.';
}

export async function listPaymentOverview(actorId: number): Promise<PaymentOverviewItem[]> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  return database.getAllAsync<PaymentOverviewItem>(
    `SELECT r.id AS registrationId,
            p.full_name AS participantName,
            r.registration_number AS registrationNumber,
            r.package_name_snapshot AS packageName,
            r.payment_status AS paymentStatus,
            r.package_price_minor_units AS priceMinorUnits,
            COALESCE(SUM(pay.amount_minor_units), 0) AS paidMinorUnits,
            MAX(r.package_price_minor_units - COALESCE(SUM(pay.amount_minor_units), 0), 0)
              AS balanceMinorUnits
     FROM registrations r
     JOIN participants p ON p.id = r.participant_id
     JOIN conferences c ON c.id = r.conference_id
     LEFT JOIN payments pay ON pay.registration_id = r.id
     WHERE c.status = 'active'
     GROUP BY r.id
     ORDER BY balanceMinorUnits DESC, r.created_at DESC`,
  );
}

export async function recordPayment(
  actorId: number,
  registrationId: number,
  input: PaymentInput,
): Promise<void> {
  await requireAdministrator(actorId);
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));
  if (!Number.isSafeInteger(registrationId) || registrationId <= 0) {
    throw new Error('Select a valid registration.');
  }
  const values = parsed.data;
  const database = await getDatabase();
  const paidAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await requireAdministrator(actorId);
    const registration = await database.getFirstAsync<{
      conferenceId: number;
      conferenceStatus: string;
      participantName: string;
      registrationNumber: string;
      priceMinorUnits: number;
      paymentStatus: string;
    }>(
      `SELECT r.conference_id AS conferenceId, c.status AS conferenceStatus,
              p.full_name AS participantName,
              r.registration_number AS registrationNumber,
              r.package_price_minor_units AS priceMinorUnits,
              r.payment_status AS paymentStatus
       FROM registrations r
       JOIN conferences c ON c.id = r.conference_id
       JOIN participants p ON p.id = r.participant_id
       WHERE r.id = ?`,
      registrationId,
    );
    if (!registration || registration.conferenceStatus !== 'active') {
      throw new Error('Payments can only be recorded for registrations in the active conference.');
    }
    if (registration.paymentStatus === 'waived' || registration.priceMinorUnits === 0) {
      throw new Error('This registration is waived and cannot accept a payment.');
    }

    const paymentTotals = await database.getFirstAsync<{ paidMinorUnits: number }>(
      'SELECT COALESCE(SUM(amount_minor_units), 0) AS paidMinorUnits FROM payments WHERE registration_id = ?',
      registrationId,
    );
    const paidMinorUnits = paymentTotals?.paidMinorUnits ?? 0;
    const balanceMinorUnits = registration.priceMinorUnits - paidMinorUnits;
    if (values.amountMinorUnits > balanceMinorUnits) {
      throw new Error(`Payment exceeds the outstanding balance of ${balanceMinorUnits}.`);
    }

    await database.runAsync(
      `INSERT INTO payments (
         registration_id, amount_minor_units, method, reference, notes, paid_at, created_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      registrationId,
      values.amountMinorUnits,
      values.method,
      values.reference || null,
      values.notes || null,
      paidAt,
      actorId,
    );

    const newPaidTotal = paidMinorUnits + values.amountMinorUnits;
    const paymentStatus = newPaidTotal === registration.priceMinorUnits ? 'paid' : 'partial';
    await database.runAsync(
      'UPDATE registrations SET payment_status = ? WHERE id = ?',
      paymentStatus,
      registrationId,
    );

    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'PAYMENT_RECORDED', 'registration', ?, ?, ?)`,
      actorId,
      registrationId,
      JSON.stringify({
        participantName: registration.participantName,
        registrationNumber: registration.registrationNumber,
        amountMinorUnits: values.amountMinorUnits,
        balanceMinorUnits: balanceMinorUnits - values.amountMinorUnits,
      }),
      paidAt,
    );
  });
}
