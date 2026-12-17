import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { WhatsAppSettingsClient } from '@/components/settings/whatsapp-settings-client';

export default async function WhatsAppSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  return (
    <WhatsAppSettingsClient
      envStatus={{
        phoneNumberId: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
        accessToken: Boolean(process.env.WHATSAPP_ACCESS_TOKEN),
        appSecret: Boolean(process.env.WHATSAPP_APP_SECRET),
        verifyToken: Boolean(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN),
      }}
    />
  );
}
