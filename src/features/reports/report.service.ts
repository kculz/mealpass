import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { getDatabase } from '@/src/database/connection';
import { requireAdministrator } from '@/src/features/auth/auth.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import {
  getActiveConference,
  getDashboardSummary,
  type ActiveConference,
  type DashboardSummary,
} from '@/src/features/registrations/registration.service';

export type DailyMealBreakdownRow = {
  mealDate: string;
  mealType: MealType;
  entitled: number;
  served: number;
};

export type PaymentStatusSummary = {
  paid: number;
  partial: number;
  pending: number;
  waived: number;
};

export type ConferenceReport = {
  conference: ActiveConference | null;
  summary: DashboardSummary;
  dailyBreakdown: DailyMealBreakdownRow[];
  paymentBreakdown: PaymentStatusSummary;
};

export async function getConferenceReport(actorId: number): Promise<ConferenceReport> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  const [conference, summary] = await Promise.all([
    getActiveConference(actorId),
    getDashboardSummary(actorId),
  ]);

  if (!conference) {
    return {
      conference: null,
      summary,
      dailyBreakdown: [],
      paymentBreakdown: { paid: 0, partial: 0, pending: 0, waived: 0 },
    };
  }

  const [dailyRows, paymentRows] = await Promise.all([
    database.getAllAsync<DailyMealBreakdownRow>(
      `SELECT e.meal_date AS mealDate,
              e.meal_type AS mealType,
              COUNT(*) AS entitled,
              SUM(CASE WHEN mr.id IS NOT NULL THEN 1 ELSE 0 END) AS served
       FROM entitlements e
       JOIN registrations r ON r.id = e.registration_id
       LEFT JOIN meal_redemptions mr
         ON mr.registration_id = e.registration_id
        AND mr.meal_date = e.meal_date
        AND mr.meal_type = e.meal_type
       WHERE r.conference_id = ? AND r.status = 'active'
       GROUP BY e.meal_date, e.meal_type
       ORDER BY e.meal_date ASC,
         CASE e.meal_type WHEN 'breakfast' THEN 1 WHEN 'lunch' THEN 2 ELSE 3 END`,
      conference.id,
    ),
    database.getAllAsync<{ paymentStatus: keyof PaymentStatusSummary; total: number }>(
      `SELECT payment_status AS paymentStatus, COUNT(*) AS total
       FROM registrations
       WHERE conference_id = ? AND status = 'active'
       GROUP BY payment_status`,
      conference.id,
    ),
  ]);

  const paymentBreakdown: PaymentStatusSummary = { paid: 0, partial: 0, pending: 0, waived: 0 };
  for (const row of paymentRows) {
    paymentBreakdown[row.paymentStatus] = row.total;
  }

  return {
    conference,
    summary,
    dailyBreakdown: dailyRows,
    paymentBreakdown,
  };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildReportHtml(report: ConferenceReport): string {
  const title = report.conference ? escapeHtml(report.conference.name) : 'MealPass Report';
  const subtitle = report.conference
    ? `${escapeHtml(report.conference.venue)} · ${escapeHtml(report.conference.startDate)} to ${escapeHtml(report.conference.endDate)}`
    : 'No active conference';

  const dailyRowsHtml =
    report.dailyBreakdown.length === 0
      ? '<tr><td colspan="4">No meal entitlements recorded.</td></tr>'
      : report.dailyBreakdown
          .map(
            (row) =>
              `<tr>
                <td>${escapeHtml(row.mealDate)}</td>
                <td style="text-transform:capitalize;">${escapeHtml(row.mealType)}</td>
                <td>${row.served}</td>
                <td>${row.entitled}</td>
              </tr>`,
          )
          .join('');

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F1E46; margin: 32px; }
      .header { border-bottom: 3px solid #2563EB; padding-bottom: 12px; margin-bottom: 24px; }
      .eyebrow { color: #DC2626; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; }
      h1 { margin: 6px 0 4px; font-size: 24px; color: #1E3A8A; }
      .sub { color: #5B6B8C; font-size: 13px; }
      .grid { display: flex; gap: 12px; margin-bottom: 24px; flex-wrap: wrap; }
      .card { flex: 1; min-width: 140px; border: 1px solid #DCE6F7; border-radius: 10px; padding: 12px 14px; background: #F8FAFF; }
      .card-label { font-size: 11px; color: #5B6B8C; }
      .card-val { font-size: 20px; font-weight: 700; color: #0F1E46; margin-top: 4px; }
      h2 { font-size: 15px; color: #1E3A8A; margin: 20px 0 10px; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      th, td { border-bottom: 1px solid #DCE6F7; padding: 8px 10px; text-align: left; }
      th { background: #EFF4FF; color: #1E3A8A; font-weight: 600; }
    </style>
  </head>
  <body>
    <div class="header">
      <div class="eyebrow">MealPass Conference Report</div>
      <h1>${title}</h1>
      <div class="sub">${subtitle}</div>
    </div>
    <div class="grid">
      <div class="card"><div class="card-label">Participants</div><div class="card-val">${report.summary.participants}</div></div>
      <div class="card"><div class="card-label">Meals Served</div><div class="card-val">${report.summary.mealsServed}</div></div>
      <div class="card"><div class="card-label">Meals Remaining</div><div class="card-val">${report.summary.mealsRemaining}</div></div>
      <div class="card"><div class="card-label">Collected (minor)</div><div class="card-val">${report.summary.paymentsCollectedMinorUnits.toLocaleString()}</div></div>
    </div>
    <h2>Meal Service by Date</h2>
    <table>
      <thead><tr><th>Date</th><th>Meal</th><th>Served</th><th>Entitled</th></tr></thead>
      <tbody>${dailyRowsHtml}</tbody>
    </table>
  </body>
</html>`;
}

export async function printConferenceReport(report: ConferenceReport) {
  await Print.printAsync({ html: buildReportHtml(report) });
}

export async function shareConferenceReportPdf(report: ConferenceReport) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is not available on this device.');
  }
  const { uri } = await Print.printToFileAsync({ html: buildReportHtml(report) });
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Share MealPass conference report',
  });
}
