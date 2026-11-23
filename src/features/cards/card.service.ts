import * as Crypto from 'expo-crypto';
import * as QRCode from 'qrcode';

import { getDatabase } from '@/src/database/connection';
import { requireAdministrator } from '@/src/features/auth/auth.service';
import { cardQrPayloadSchema, type CardQrPayload } from './card.schemas';

export type CardRecord = {
  registrationId: number;
  participantName: string;
  participantPhone: string | null;
  registrationNumber: string;
  conferenceName: string;
  conferenceStartDate: string;
  conferenceEndDate: string;
  packageName: string;
  cardId: string;
  registrationStatus: 'active' | 'suspended' | 'cancelled';
};

function firstValidationMessage(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? 'The card information is invalid.';
}

export const DEFAULT_CARD_GREETING = 'Please enjoy your meal 🍽️';

export async function getCardGreeting(): Promise<string> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_settings WHERE key = 'card_greeting'`,
  );
  return row?.value?.trim() || DEFAULT_CARD_GREETING;
}

export async function saveCardGreeting(actorId: number, greeting: string): Promise<string> {
  await requireAdministrator(actorId);
  const cleaned = greeting.trim() || DEFAULT_CARD_GREETING;
  if (cleaned.length > 80) {
    throw new Error('Keep the card message under 80 characters.');
  }
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO app_settings (key, value)
     VALUES ('card_greeting', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    cleaned,
  );
  return cleaned;
}

export function createCardQrPayload(cardId: string): string {
  const parsed = cardQrPayloadSchema.safeParse({ v: 1, cardId });
  if (!parsed.success) throw new Error(firstValidationMessage(parsed.error));
  return JSON.stringify(parsed.data);
}

export function parseCardQrPayload(value: string): CardQrPayload {
  let decoded: unknown;
  try {
    decoded = JSON.parse(value);
  } catch {
    throw new Error('This is not a valid MealPass QR payload.');
  }
  const parsed = cardQrPayloadSchema.safeParse(decoded);
  if (!parsed.success) throw new Error('This MealPass QR payload is invalid or unsupported.');
  return parsed.data;
}

export async function createCardQrSvg(cardId: string): Promise<string> {
  return QRCode.toString(createCardQrPayload(cardId), {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 320,
  });
}

export async function listActiveCards(actorId: number): Promise<CardRecord[]> {
  await requireAdministrator(actorId);
  const database = await getDatabase();
  return database.getAllAsync<CardRecord>(
    `SELECT r.id AS registrationId, p.full_name AS participantName,
            p.phone AS participantPhone,
            r.registration_number AS registrationNumber, c.name AS conferenceName,
            c.start_date AS conferenceStartDate, c.end_date AS conferenceEndDate,
            r.package_name_snapshot AS packageName, r.card_id AS cardId,
            r.status AS registrationStatus
     FROM registrations r
     JOIN participants p ON p.id = r.participant_id
     JOIN conferences c ON c.id = r.conference_id
     WHERE c.status = 'active' AND r.status = 'active'
     ORDER BY p.full_name COLLATE NOCASE, r.id`,
  );
}

export async function getActiveCard(
  actorId: number,
  registrationId: number,
): Promise<CardRecord | null> {
  await requireAdministrator(actorId);
  if (!Number.isSafeInteger(registrationId) || registrationId <= 0) {
    throw new Error('Select a valid registration.');
  }
  const database = await getDatabase();
  return database.getFirstAsync<CardRecord>(
    `SELECT r.id AS registrationId, p.full_name AS participantName,
            p.phone AS participantPhone,
            r.registration_number AS registrationNumber, c.name AS conferenceName,
            c.start_date AS conferenceStartDate, c.end_date AS conferenceEndDate,
            r.package_name_snapshot AS packageName, r.card_id AS cardId,
            r.status AS registrationStatus
     FROM registrations r
     JOIN participants p ON p.id = r.participant_id
     JOIN conferences c ON c.id = r.conference_id
     WHERE r.id = ? AND r.status = 'active' AND c.status = 'active'`,
    registrationId,
  );
}

export async function replaceLostCard(actorId: number, registrationId: number): Promise<string> {
  await requireAdministrator(actorId);
  if (!Number.isSafeInteger(registrationId) || registrationId <= 0) {
    throw new Error('Select a valid registration.');
  }
  const database = await getDatabase();
  const replacementCardId = Crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await requireAdministrator(actorId);
    const registration = await database.getFirstAsync<{
      registrationNumber: string;
      conferenceId: number;
    }>(
      `SELECT r.registration_number AS registrationNumber, r.conference_id AS conferenceId
       FROM registrations r
       JOIN conferences c ON c.id = r.conference_id
       WHERE r.id = ? AND r.status = 'active' AND c.status = 'active'`,
      registrationId,
    );
    if (!registration) {
      throw new Error('Only active registrations in the current conference can replace a card.');
    }

    await database.runAsync(
      'UPDATE registrations SET card_id = ? WHERE id = ?',
      replacementCardId,
      registrationId,
    );
    await database.runAsync(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, created_at)
       VALUES (?, 'CARD_REPLACED', 'registration', ?, ?, ?)`,
      actorId,
      registrationId,
      JSON.stringify({
        registrationNumber: registration.registrationNumber,
        previousCardInvalidated: true,
      }),
      createdAt,
    );
  });

  return replacementCardId;
}

export async function createCardsPrintHtml(cards: CardRecord[]): Promise<string> {
  if (cards.length === 0) throw new Error('There are no active cards to print.');
  const greeting = await getCardGreeting();
  const pages: string[] = [];
  for (const card of cards) {
    const svg = await createCardQrSvg(card.cardId);
    const phoneDisplay = card.participantPhone?.trim() ? card.participantPhone.trim() : '—';
    pages.push(`<article class="card">
      <div class="watermark">Evangelical Assemblies of Christ</div>
      <header class="card-header">
        <span class="conf-title">${escapeHtml(card.conferenceName)}</span>
        <span class="brand-pill">MEALPASS</span>
      </header>
      <div class="card-body">
        <div class="info">
          <div class="rows">
            <div class="row"><span class="lbl">Package:</span> <strong>${escapeHtml(card.packageName)}</strong></div>
            <div class="row"><span class="lbl">Name:</span> <strong>${escapeHtml(card.participantName)}</strong></div>
            <div class="row"><span class="lbl">Phone:</span> <span>${escapeHtml(phoneDisplay)}</span></div>
            <div class="row"><span class="lbl">Card Number:</span> <strong>${escapeHtml(card.registrationNumber)}</strong></div>
            <div class="row"><span class="lbl">Dates:</span> <span>${escapeHtml(card.conferenceStartDate)} – ${escapeHtml(card.conferenceEndDate)}</span></div>
          </div>
          <div class="footer">
            <span class="greeting">${escapeHtml(greeting)}</span>
            <span class="powered">Powered by Posfac</span>
          </div>
        </div>
        <div class="qr-box">
          <div class="qr">${svg}</div>
        </div>
      </div>
    </article>`);
  }

  return `<!doctype html>
    <html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <style>
      @page { size: A4 portrait; margin: 8mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #0F1E46; font-family: Arial, Helvetica, sans-serif; background: #FFFFFF; }
      main {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 4mm;
      }
      .card {
        position: relative;
        height: 43mm;
        border: 1.5px solid #1E3A8A;
        border-radius: 3mm;
        background: #FFFFFF;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .watermark {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.8px;
        text-transform: uppercase;
        color: #0F1E46;
        opacity: 0.065;
        transform: rotate(-16deg);
        pointer-events: none;
        z-index: 0;
        padding: 0 6mm;
      }
      .card-header {
        position: relative;
        z-index: 1;
        background: #EFF4FF;
        border-bottom: 1.5px solid #1E3A8A;
        padding: 1.5mm 3mm;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 2mm;
      }
      .conf-title {
        color: #0F1E46;
        font-size: 8.5px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.4px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .brand-pill {
        border: 1px solid #DC2626;
        color: #DC2626;
        background: #FFFFFF;
        font-size: 7px;
        font-weight: 800;
        padding: 0.4mm 1.8mm;
        border-radius: 999px;
        letter-spacing: 0.6px;
        flex-shrink: 0;
      }
      .card-body {
        position: relative;
        z-index: 1;
        flex: 1;
        padding: 2mm 3mm;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 2.5mm;
        min-height: 0;
      }
      .info {
        flex: 1;
        min-width: 0;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .rows {
        display: flex;
        flex-direction: column;
        gap: 0.6mm;
      }
      .row {
        font-size: 7.8px;
        line-height: 1.2;
        color: #0F1E46;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .row .lbl {
        color: #334155;
        font-weight: 600;
      }
      .row strong {
        color: #0F1E46;
        font-weight: 800;
      }
      .footer {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 2mm;
        border-top: 1px solid #CBD5E1;
        padding-top: 0.8mm;
      }
      .greeting {
        font-size: 7px;
        font-weight: 700;
        color: #1E3A8A;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .powered {
        font-size: 6px;
        color: #475569;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .qr-box {
        width: 27mm;
        height: 27mm;
        flex-shrink: 0;
        padding: 1mm;
        border-radius: 2mm;
        border: 1.5px solid #1E3A8A;
        background: #FFFFFF;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .qr { width: 100%; height: 100%; }
      .qr svg { display: block; width: 100%; height: 100%; }
    </style></head><body><main>${pages.join('')}</main></body></html>`;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}
