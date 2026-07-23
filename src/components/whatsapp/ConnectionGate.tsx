'use client';

import React, { useState } from 'react';
import { 
  CheckCircle2, 
  AlertCircle, 
  Smartphone, 
  Copy, 
  Check, 
  ShieldCheck, 
  ExternalLink,
  HelpCircle
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface ConnectionGateProps {
  configured: boolean;
  displayPhoneNumber?: string | null;
  verifiedName?: string | null;
  qualityRating?: string | null;
}

export function ConnectionGate({
  configured,
  displayPhoneNumber,
  verifiedName,
  qualityRating,
}: ConnectionGateProps) {
  const [copied, setCopied] = useState(false);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://g7menu.com.br';
  const webhookUrl = `${appUrl}/api/webhook`;

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    toast.success('URL do Webhook copiada!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Banner de Status Oficial Meta API */}
      <Card className={`border-l-4 ${configured ? 'border-l-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20' : 'border-l-[#FF6B35] bg-amber-50/20 dark:bg-amber-950/20'}`}>
        <CardContent className="pt-6">
          <div className="flex items-start space-x-4">
            <div className={`p-3 rounded-full ${configured ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400'}`}>
              {configured ? <ShieldCheck className="w-6 h-6" /> : <Smartphone className="w-6 h-6" />}
            </div>
            <div className="flex-1">
              <div className="flex items-center space-x-2">
                <h3 className="text-lg font-semibold text-foreground">
                  {configured ? 'WhatsApp Oficial Conectado' : 'WhatsApp não configurado'}
                </h3>
                {configured ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                    ✅ API Oficial Meta Graph v21.0
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                    🟡 Requer Configuração Super Admin
                  </span>
                )}
              </div>

              <p className="text-sm text-muted-foreground mt-1">
                {configured ? (
                  <>
                    O atendimento por IA está ativo no número oficial{' '}
                    <strong className="text-foreground">{displayPhoneNumber}</strong>
                    {verifiedName && <> ({verifiedName})</>}. Não é necessário escaneamento de QR Code.
                  </>
                ) : (
                  <>
                    Esta conta ainda não possui as chaves oficiais da Meta WhatsApp Cloud API configuradas pelo Super Admin.
                  </>
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Checklist de Passos para Ativação */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#FF6B35]" />
            Como conectar seu WhatsApp Oficial
          </CardTitle>
          <CardDescription>
            Siga os passos abaixo para autorizar o seu número na plataforma oficial da Meta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="space-y-3 text-sm text-muted-foreground">
            <li className="flex items-start gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FF6B35] text-xs font-bold text-white">1</span>
              <div>
                <strong className="text-foreground">Criar um aplicativo na Meta Developers:</strong> Acesse{' '}
                <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="text-[#FF6B35] hover:underline inline-flex items-center gap-1">
                  developers.facebook.com <ExternalLink className="w-3 h-3" />
                </a>{' '}
                e crie um app do tipo Empresa.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FF6B35] text-xs font-bold text-white">2</span>
              <div>
                <strong className="text-foreground">Adicionar o Produto WhatsApp:</strong> No painel do app Meta, clique em Adicionar Produto &gt; WhatsApp.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FF6B35] text-xs font-bold text-white">3</span>
              <div>
                <strong className="text-foreground">Obter Phone Number ID e System User Token:</strong> Copie o Phone Number ID e gere um System User Token permanente com a permissão <code>whatsapp_business_messaging</code>.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FF6B35] text-xs font-bold text-white">4</span>
              <div>
                <strong className="text-foreground">Configurar o Webhook Unificado:</strong> Adicione o Webhook da plataforma no Meta Developers:
                <div className="flex items-center gap-2 mt-2">
                  <code className="bg-muted px-3 py-1 rounded text-xs font-mono text-foreground">{webhookUrl}</code>
                  <Button variant="outline" size="sm" onClick={handleCopyWebhook}>
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FF6B35] text-xs font-bold text-white">5</span>
              <div>
                <strong className="text-foreground">Envio de Chaves:</strong> Envie o Phone Number ID e o Access Token para o Super Admin registrar sua conta no painel administrativo.
              </div>
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
