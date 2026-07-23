import React from 'react';
import { redirect } from 'next/navigation';
import { checkSuperAdmin } from '@/lib/auth/admin-check';
import { createClient } from '@/lib/supabase/server';
import { WhatsAppConfigClient } from './whatsapp-config-client';

interface AdminWhatsAppConfigPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminWhatsAppConfigPage({ params }: AdminWhatsAppConfigPageProps) {
  const { id } = await params;

  // 1. Verificação de autorização de Super Admin
  const isAdmin = await checkSuperAdmin();
  if (!isAdmin) {
    redirect('/dashboard');
  }

  const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('mock-project') || !process.env.SUPABASE_SERVICE_ROLE_KEY;

  let accountName = 'Cliente';
  let initialConfig = {
    phoneNumberId: '',
    wabaId: '',
    accessToken: '',
    appSecret: '',
    displayPhoneNumber: '',
    verifiedName: '',
    qualityRating: '',
    configured: false,
    webhookVerifyToken: '',
  };

  if (isMockMode) {
    accountName = 'GVitor Sistemas (Simulado)';
    initialConfig = {
      phoneNumberId: '123456789',
      wabaId: '987654321',
      accessToken: 'EAAG...mock',
      appSecret: 'secret_mock_123',
      displayPhoneNumber: '+55 11 99999-9999',
      verifiedName: 'GVitor Delivery',
      qualityRating: 'GREEN',
      configured: true,
      webhookVerifyToken: 'g7menu_verify_token',
    };
  } else {
    const supabase = await createClient();

    const { data: accountData } = await supabase
      .from('accounts')
      .select(`
        name,
        whatsapp_phone_number_id,
        whatsapp_waba_id,
        whatsapp_access_token,
        whatsapp_app_secret,
        whatsapp_display_phone_number,
        whatsapp_verified_name,
        whatsapp_quality_rating,
        whatsapp_configured,
        whatsapp_webhook_verify_token
      `)
      .eq('id', id)
      .maybeSingle();

    if (!accountData) {
      redirect('/admin/accounts');
    }

    accountName = accountData.name || 'Cliente';
    initialConfig = {
      phoneNumberId: accountData.whatsapp_phone_number_id || '',
      wabaId: accountData.whatsapp_waba_id || '',
      accessToken: accountData.whatsapp_access_token || '',
      appSecret: accountData.whatsapp_app_secret || '',
      displayPhoneNumber: accountData.whatsapp_display_phone_number || '',
      verifiedName: accountData.whatsapp_verified_name || '',
      qualityRating: accountData.whatsapp_quality_rating || '',
      configured: Boolean(accountData.whatsapp_configured),
      webhookVerifyToken: accountData.whatsapp_webhook_verify_token || '',
    };
  }

  return (
    <WhatsAppConfigClient
      accountId={id}
      accountName={accountName}
      initialConfig={initialConfig}
    />
  );
}
