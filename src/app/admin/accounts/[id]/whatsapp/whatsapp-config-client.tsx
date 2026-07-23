'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  CheckCircle2, 
  AlertCircle, 
  Smartphone, 
  ShieldAlert, 
  Save, 
  Key, 
  Link2, 
  Copy, 
  Check, 
  RefreshCw,
  Info
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import Link from 'next/link';

interface WhatsAppConfigClientProps {
  accountId: string;
  accountName: string;
  initialConfig: {
    phoneNumberId: string;
    wabaId: string;
    accessToken: string;
    appSecret: string;
    displayPhoneNumber: string;
    verifiedName: string;
    qualityRating: string;
    configured: boolean;
    webhookVerifyToken: string;
  };
}

export function WhatsAppConfigClient({
  accountId,
  accountName,
  initialConfig
}: WhatsAppConfigClientProps) {
  const router = useRouter();

  const [phoneNumberId, setPhoneNumberId] = useState(initialConfig.phoneNumberId || '');
  const [wabaId, setWabaId] = useState(initialConfig.wabaId || '');
  const [accessToken, setAccessToken] = useState(initialConfig.accessToken || '');
  const [appSecret, setAppSecret] = useState(initialConfig.appSecret || '');
  const [verifyToken, setVerifyToken] = useState(initialConfig.webhookVerifyToken || '');

  const [statusInfo, setStatusInfo] = useState({
    configured: initialConfig.configured,
    displayPhoneNumber: initialConfig.displayPhoneNumber,
    verifiedName: initialConfig.verifiedName,
    qualityRating: initialConfig.qualityRating,
  });

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://g7menu.com.br';
  const webhookUrl = `${appUrl}/api/webhook`;

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    toast.success('URL do Webhook copiada para a área de transferência!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!phoneNumberId.trim() || !accessToken.trim()) {
      toast.error('Phone Number ID e Access Token são obrigatórios.');
      return;
    }

    try {
      setSaving(true);
      setTesting(true);

      const res = await fetch(`/api/admin/accounts/${accountId}/whatsapp`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone_number_id: phoneNumberId.trim(),
          waba_id: wabaId.trim(),
          access_token: accessToken.trim(),
          app_secret: appSecret.trim(),
          verify_token: verifyToken.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Erro ao validar credenciais na Meta API.');
      }

      setStatusInfo({
        configured: true,
        displayPhoneNumber: data.info.display_phone_number,
        verifiedName: data.info.verified_name,
        qualityRating: data.info.quality_rating,
      });

      toast.success('✅ Conexão com Meta WhatsApp API validada e salva com sucesso!');
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || 'Falha ao salvar e testar conexão.');
    } finally {
      setSaving(false);
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href={`/admin/accounts/${accountId}`}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Voltar ao Cliente
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Configuração Meta WhatsApp API
            </h1>
            <p className="text-sm text-muted-foreground">
              Cliente: <span className="font-semibold text-foreground">{accountName}</span> ({accountId})
            </p>
          </div>
        </div>
      </div>

      {/* Status Banner */}
      <Card className="border-l-4 border-l-[#FF6B35]">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className={`p-3 rounded-full ${statusInfo.configured ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400'}`}>
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-semibold">
                    {statusInfo.configured ? 'WhatsApp Oficial Conectado' : 'WhatsApp Pendente de Configuração'}
                  </h3>
                  {statusInfo.configured ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                      🟢 Ativo (Meta Graph API v21.0)
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                      🟡 Desconectado
                    </span>
                  )}
                </div>
                {statusInfo.configured && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Número: <strong className="text-foreground">{statusInfo.displayPhoneNumber}</strong> | 
                    Nome Verificado: <strong className="text-foreground">{statusInfo.verifiedName || 'N/A'}</strong> | 
                    Qualidade: <span className="uppercase font-medium text-emerald-600">{statusInfo.qualityRating || 'GREEN'}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Checklist Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#FF6B35]" />
            Dados do Webhook Único (Configuração no Meta Developers)
          </CardTitle>
          <CardDescription>
            Configure estes dados no painel da Meta em <strong>App Meta → WhatsApp → Configuração de Webhook</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs uppercase text-muted-foreground font-bold">Callback URL (Webhook)</Label>
              <div className="flex space-x-2">
                <Input value={webhookUrl} readOnly className="bg-muted font-mono text-sm" />
                <Button variant="outline" onClick={handleCopyWebhook}>
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs uppercase text-muted-foreground font-bold">Campos do Webhook para Subscrever</Label>
              <Input value="messages" readOnly className="bg-muted font-mono text-sm" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Credentials Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Key className="w-5 h-5 text-[#FF6B35]" />
            Credenciais da Account (Meta Graph API)
          </CardTitle>
          <CardDescription>
            Preencha os identificadores do aplicativo da Meta para vincular o número desta account ao atendimento por IA.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveAndTest} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="phone_number_id">Phone Number ID *</Label>
                <Input
                  id="phone_number_id"
                  placeholder="Ex: 538920194829104"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">ID do número obtido na aba WhatsApp &gt; Configurações da API no Meta Developers.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="waba_id">WABA ID (WhatsApp Business Account ID)</Label>
                <Input
                  id="waba_id"
                  placeholder="Ex: 104829102938401"
                  value={wabaId}
                  onChange={(e) => setWabaId(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">ID da Conta do WhatsApp Business no Gerenciador de Negócios Meta.</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="access_token">System User Access Token * (Token Permanente)</Label>
              <Input
                id="access_token"
                type="password"
                placeholder="EAAG..."
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Gere um token permanente de System User na Meta Business Suite com as permissões <code>whatsapp_business_messaging</code> e <code>whatsapp_business_management</code>.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="app_secret">App Secret (para validação HMAC)</Label>
                <Input
                  id="app_secret"
                  type="password"
                  placeholder="Chave secreta do app Meta"
                  value={appSecret}
                  onChange={(e) => setAppSecret(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Usado para validar a integridade dos webhooks recebidos no servidor via HMAC-SHA256.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="verify_token">Verify Token (Documental / Opcional)</Label>
                <Input
                  id="verify_token"
                  placeholder="Ex: g7menu_verify_token"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Token documental registrado nesta account para auditoria.</p>
              </div>
            </div>

            {/* Security Warning */}
            <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-sm flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 flex-shrink-0 text-amber-600 mt-0.5" />
              <div>
                <strong className="font-semibold block mb-1">Aviso de Segurança Importante:</strong>
                Este Access Token concede controle total de envio e leitura de mensagens para o número de WhatsApp cadastrado. Certifique-se de utilizar tokens de System User com permissões restritas.
              </div>
            </div>

            <div className="flex justify-end space-x-4 pt-4 border-t">
              <Button type="submit" disabled={saving} className="bg-[#FF6B35] hover:bg-[#e05a2b] text-white">
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Testando & Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Testar Conexão & Salvar Credenciais
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
