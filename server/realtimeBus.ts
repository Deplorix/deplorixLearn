import type { Response } from 'express';

export interface RealtimeEventPayload {
  event: string;
  entity: string;
  action: string;
  data?: any;
  target_user_id?: string;
  target_role?: string;
  timestamp: string;
}

interface SseClient {
  id: string;
  userId?: string;
  role?: string;
  res: Response;
}

const clients = new Map<string, SseClient>();

export function registerSseClient(id: string, res: Response, userId?: string, role?: string) {
  clients.set(id, { id, userId, role, res });
}

export function unregisterSseClient(id: string) {
  clients.delete(id);
}

export function broadcastRealtimeEvent(payload: Omit<RealtimeEventPayload, 'timestamp'>) {
  const fullPayload: RealtimeEventPayload = {
    ...payload,
    timestamp: new Date().toISOString(),
  };
  const serialized = `event: update\ndata: ${JSON.stringify(fullPayload)}\n\n`;

  for (const client of clients.values()) {
    try {
      if (fullPayload.entity === 'NOTIFICATION') {
        if (fullPayload.target_user_id && fullPayload.target_user_id !== 'ALL') {
          if (!client.userId || client.userId !== fullPayload.target_user_id) {
            continue;
          }
        }
        if (fullPayload.target_role && fullPayload.target_role !== 'ALL') {
          if (!client.role || client.role !== fullPayload.target_role) {
            continue;
          }
        }
      } else {
        if (
          fullPayload.target_user_id &&
          fullPayload.target_user_id !== 'ALL' &&
          client.userId &&
          client.userId !== fullPayload.target_user_id &&
          client.role !== 'SUPER_ADMIN' &&
          client.role !== 'ADMIN'
        ) {
          continue;
        }
        if (
          fullPayload.target_role &&
          fullPayload.target_role !== 'ALL' &&
          client.role &&
          client.role !== fullPayload.target_role &&
          client.role !== 'SUPER_ADMIN'
        ) {
          continue;
        }
      }
      client.res.write(serialized);
    } catch {
      clients.delete(client.id);
    }
  }
}

export function sendMetaWhatsAppIfConfigured(toPhone: string, message: string) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken) return;

  const digits = (toPhone || '').replace(/\D/g, '');
  if (digits.length < 10) return;
  const normalized = digits.length === 10 ? `91${digits}` : digits;

  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';
  fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalized,
      type: 'text',
      text: { body: message },
    }),
  }).catch((err) => {
    console.warn('[WhatsApp Cloud API] Dispatch notice:', err?.message || err);
  });
}
