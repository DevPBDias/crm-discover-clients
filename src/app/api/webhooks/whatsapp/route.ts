import { verifyMetaWebhookSignature } from '@/services/whatsapp/client';
import { processWhatsAppWebhookPayload } from '@/modules/whatsapp/processor';

/**
 * Meta Webhook Verification (GET).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (
    mode === 'subscribe' &&
    token &&
    token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN &&
    challenge
  ) {
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return new Response('Forbidden', { status: 403 });
}

/**
 * Meta Webhook Receiver (POST) — validates HMAC-SHA256 and dispatches async processing.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get('x-hub-signature-256');

  if (!verifyMetaWebhookSignature(rawBody, signature)) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as Parameters<
      typeof processWhatsAppWebhookPayload
    >[0];
    // Fire and forget so Meta receives HTTP 200 immediately (< 500ms)
    void processWhatsAppWebhookPayload(payload);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  return new Response('OK', { status: 200 });
}
