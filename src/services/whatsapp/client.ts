import crypto from 'node:crypto';

const GRAPH_API_VERSION = 'v21.0';

export interface SendMessageResponse {
  messaging_product: string;
  contacts?: { input: string; wa_id: string }[];
  messages?: { id: string }[];
}

function getWhatsAppCredentials() {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !accessToken) {
    throw new Error(
      'Credenciais do WhatsApp não configuradas (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN).'
    );
  }

  return { phoneNumberId, accessToken };
}

/**
 * Validates the Meta `x-hub-signature-256` header using constant-time comparison.
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret || !signatureHeader) return false;

  const expected =
    'sha256=' +
    crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');

  const sigBuf = Buffer.from(signatureHeader, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Sends a free-form text message (valid only inside the 24h customer service window).
 */
export async function sendWhatsAppTextMessage(
  toPhone: string,
  bodyText: string
): Promise<SendMessageResponse> {
  const { phoneNumberId, accessToken } = getWhatsAppCredentials();
  const cleanPhone = toPhone.replace(/\D/g, '');

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanPhone,
        type: 'text',
        text: { preview_url: false, body: bodyText },
      }),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`WhatsApp API error (${res.status}): ${errText}`);
  }

  return (await res.json()) as SendMessageResponse;
}

/**
 * Sends an approved Meta template message (allowed outside the 24h window).
 */
export async function sendWhatsAppTemplateMessage(params: {
  toPhone: string;
  templateName: string;
  languageCode?: string;
  bodyParameters?: string[];
}): Promise<SendMessageResponse> {
  const { phoneNumberId, accessToken } = getWhatsAppCredentials();
  const cleanPhone = params.toPhone.replace(/\D/g, '');

  const components =
    params.bodyParameters && params.bodyParameters.length > 0
      ? [
          {
            type: 'body',
            parameters: params.bodyParameters.map((text) => ({
              type: 'text',
              text,
            })),
          },
        ]
      : [];

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'template',
        template: {
          name: params.templateName,
          language: { code: params.languageCode ?? 'pt_BR' },
          ...(components.length > 0 ? { components } : {}),
        },
      }),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`WhatsApp Template API error (${res.status}): ${errText}`);
  }

  return (await res.json()) as SendMessageResponse;
}
