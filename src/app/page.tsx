import React from 'react'
import Link from 'next/link'
import { 
  UtensilsCrossed, 
  Bot, 
  ShoppingBag, 
  Zap, 
  QrCode, 
  ArrowRight, 
  Check, 
  Palette, 
  Smartphone,
  ShieldCheck,
  TrendingUp,
  Clock
} from 'lucide-react'
import { G7MenuLogo } from '@/components/ui/g7-menu-logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const metadata = {
  title: 'G7 MENU — Delivery Inteligente com Atendente IA no WhatsApp',
  description: 'Sua plataforma completa de delivery com cardápio digital interativo, atendente de IA no WhatsApp e zero comissões por pedido.',
}

export default function LandingPage() {
  const features = [
    {
      icon: Bot,
      title: "Atendente IA no WhatsApp",
      description: "Atendimento automático 24/7. A inteligência artificial apresenta o cardápio, tira dúvidas de clientes, anota adicionais e fecha o pedido com rapidez."
    },
    {
      icon: UtensilsCrossed,
      title: "Cardápio Digital Interativo",
      description: "Cardápio digital leve, moderno e adaptado para celulares. Seus clientes escolhem adicionais, observações e formas de pagamento sem complicação."
    },
    {
      icon: TrendingUp,
      title: "Zero Comissões por Venda",
      description: "Sua margem de lucro fica 100% com você. Chega de pagar 20% a 30% por cada prato vendido em marketplaces tradicionais."
    },
    {
      icon: Palette,
      title: "Identidade & Cores Personalizáveis",
      description: "Seu estabelecimento no controle total. Personalize o cardápio com sua logomarca, banner e paleta de cores exclusiva."
    },
    {
      icon: ShoppingBag,
      title: "Gestão do Pedido à Cozinha",
      description: "Painel de controle em tempo real para visualizar pedidos, alterar status de preparo, atribuir motoboys e imprimir comandas."
    },
    {
      icon: Zap,
      title: "Disparos & Fidelização no WhatsApp",
      description: "Envie ofertas da semana, cupons de desconto e novidades diretamente no WhatsApp da sua base de clientes cadastrados."
    }
  ]

  const pricingPlans = [
    {
      name: "Starter",
      price: "R$ 69",
      description: "Ideal para hamburguerias, pizzarias e docerias iniciando no delivery direto.",
      features: [
        "1 Número de WhatsApp conectado",
        "Cardápio digital ilimitado",
        "Até 300 pedidos mensais",
        "Atendente IA básico",
        "Personalização de cores & marca",
        "Painel de pedidos em tempo real",
        "Suporte via e-mail e WhatsApp"
      ],
      cta: "Começar Teste Grátis",
      popular: false
    },
    {
      name: "Pro",
      price: "R$ 149",
      description: "Para restaurantes em forte crescimento que buscam escala e inteligência.",
      features: [
        "1 Número de WhatsApp oficial",
        "Cardápio digital ilimitado",
        "Pedidos ilimitados sem comissão",
        "Atendente IA Avançado com contexto",
        "Disparos de promoções em massa",
        "Impressão de comandas automática",
        "Suporte prioritário 7 dias por semana"
      ],
      cta: "Assinar Plano Pro",
      popular: true
    },
    {
      name: "Enterprise / Franquias",
      price: "R$ 299",
      description: "Para redes de restaurantes, franquias e operações de alto volume.",
      features: [
        "Múltiplos números e unidades",
        "Pedidos e mensagens ilimitados",
        "IA treinada sob medida para seu menu",
        "Customização White-label completa",
        "Gestão multi-lojas unificada",
        "Gerente de conta dedicado",
        "SLA de suporte 24/7"
      ],
      cta: "Falar com Consultor",
      popular: false
    }
  ]

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-orange-500/20 antialiased">
      {/* Top Bar Announcement */}
      <div className="bg-black text-white text-xs font-semibold py-2 px-4 text-center border-b border-neutral-800 flex items-center justify-center gap-2">
        <span className="bg-orange-600 text-white text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full">Novo</span>
        <span>Conheça a nova versão da plataforma <strong>G7 MENU</strong> com Inteligência Artificial para Delivery!</span>
      </div>

      {/* Navigation Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <G7MenuLogo className="h-9 w-9" />
            <span className="font-black text-2xl tracking-tight text-foreground flex items-center gap-1">
              G7 <span className="text-orange-600">MENU</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-muted-foreground">
            <a href="#features" className="hover:text-orange-600 transition-colors">Recursos</a>
            <a href="#whitelabel" className="hover:text-orange-600 transition-colors">Sua Marca</a>
            <a href="#pricing" className="hover:text-orange-600 transition-colors">Planos</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-sm font-semibold hover:text-orange-600">
                Entrar
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" className="bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-md">
                Criar Conta
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-24 overflow-hidden bg-gradient-to-b from-orange-500/5 via-background to-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-500/20">
            <Bot className="h-4 w-4 text-orange-600 animate-pulse" />
            Atendimento Automático no WhatsApp com IA
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight max-w-4xl mx-auto leading-[1.1] text-foreground">
            O Sistema de Delivery com{' '}
            <span className="bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 bg-clip-text text-transparent">
              Atendente IA no WhatsApp
            </span>{' '}
            para Vender Mais sem Comissões
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed font-normal">
            Receba pedidos automaticamente no WhatsApp do seu restaurante. Ofereça um cardápio digital interativo de altíssima conversão e gerencie tudo em tempo real.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link href="/signup">
              <Button size="lg" className="w-full sm:w-auto bg-orange-600 hover:bg-orange-700 text-white text-base font-bold shadow-xl h-13 px-8 rounded-xl">
                Testar Grátis no Seu Restaurante
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <a href="#features">
              <Button variant="outline" size="lg" className="w-full sm:w-auto border-neutral-300 dark:border-neutral-800 text-base font-semibold h-13 px-7 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-900">
                Ver Funcionalidades
              </Button>
            </a>
          </div>

          {/* Interactive Feature Highlights Badges */}
          <div className="pt-6 flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-muted-foreground">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-orange-600 font-bold" />
              <span>Zero taxas por pedido</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-orange-600 font-bold" />
              <span>Configuração em 5 minutos</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-orange-600 font-bold" />
              <span>Cores & Marca 100% Personalizáveis</span>
            </div>
          </div>

          {/* App Preview Mockup */}
          <div className="pt-10 max-w-5xl mx-auto animate-in fade-in duration-700">
            <div className="rounded-2xl border-2 border-orange-500/20 bg-neutral-950 p-3 shadow-2xl">
              <div className="rounded-xl border border-neutral-800 bg-neutral-900 overflow-hidden aspect-[16/9] flex items-center justify-center relative">
                <div className="absolute inset-0 bg-gradient-to-br from-orange-600/10 via-transparent to-neutral-950" />
                <div className="flex flex-col items-center justify-center p-8 text-center space-y-5 z-10">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/30">
                    <UtensilsCrossed className="h-8 w-8" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-2xl text-white">Painel G7 MENU — Gestão em Tempo Real</h3>
                    <p className="text-sm text-neutral-400 max-w-md mx-auto mt-2 leading-relaxed">
                      Gerencie cardápio, acompanhe pedidos do WhatsApp, controle a produção da cozinha e monitore entregadores em um só lugar.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 border-t border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-foreground">
              Desenvolvido Especialmente para o seu Delivery
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto text-base sm:text-lg">
              Tecnologia de ponta para automatizar o atendimento do seu estabelecimento e impulsionar suas vendas diárias.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat, idx) => (
              <Card key={idx} className="shadow-sm hover:shadow-lg hover:border-orange-500/40 transition-all duration-300 p-7 flex flex-col gap-5 border border-border/60 rounded-2xl bg-card">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600 shrink-0">
                  <feat.icon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-lg leading-snug text-foreground">{feat.title}</h3>
                  <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{feat.description}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* White-Label / Theme Customization Section */}
      <section id="whitelabel" className="py-20 bg-black text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-orange-600/20 text-orange-400 border border-orange-500/30">
              <Palette className="h-3.5 w-3.5" />
              Sua Identidade Visual em Destaque
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              Personalize as Cores e a Marca do Seu Cardápio
            </h2>
            <p className="text-neutral-400 text-base leading-relaxed">
              O **G7 MENU** permite que cada restaurante configure sua própria paleta de cores (Laranja, Verde, Violeta, Azul, Amarelo ou Rosa) e aplique seu logotipo oficial no cardápio digital.
            </p>
            <ul className="space-y-3 pt-2">
              <li className="flex items-center gap-3 text-sm text-neutral-300">
                <Check className="h-5 w-5 text-orange-500 shrink-0" />
                <span>Escolha a cor principal do seu restaurante no painel de branding.</span>
              </li>
              <li className="flex items-center gap-3 text-sm text-neutral-300">
                <Check className="h-5 w-5 text-orange-500 shrink-0" />
                <span>Suba sua logomarca e banner de capa exclusivo.</span>
              </li>
              <li className="flex items-center gap-3 text-sm text-neutral-300">
                <Check className="h-5 w-5 text-orange-500 shrink-0" />
                <span>Cardápio 100% responsivo para celulares e leitores de QR Code.</span>
              </li>
            </ul>
          </div>

          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-4">
              <div className="flex items-center gap-3">
                <G7MenuLogo className="h-8 w-8" />
                <div>
                  <h4 className="font-bold text-sm text-white">Preview do Cardápio</h4>
                  <p className="text-xs text-neutral-400">Escolha o tema visual do cliente</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-orange-600 text-white">AO VIVO</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl border border-orange-500/50 bg-orange-500/10 text-center space-y-1">
                <div className="w-4 h-4 rounded-full bg-orange-500 mx-auto" />
                <span className="text-xs font-semibold text-orange-400">Laranja</span>
              </div>
              <div className="p-3 rounded-xl border border-neutral-800 bg-neutral-950 text-center space-y-1 opacity-70">
                <div className="w-4 h-4 rounded-full bg-emerald-500 mx-auto" />
                <span className="text-xs font-semibold text-neutral-400">Esmeralda</span>
              </div>
              <div className="p-3 rounded-xl border border-neutral-800 bg-neutral-950 text-center space-y-1 opacity-70">
                <div className="w-4 h-4 rounded-full bg-violet-500 mx-auto" />
                <span className="text-xs font-semibold text-neutral-400">Violeta</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 bg-muted/30 border-t border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-foreground">
              Planos Transparentes e Sem Surpresas
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-base">
              Escolha o plano ideal para impulsionar as vendas do seu restaurante. Cancele quando quiser.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3 max-w-5xl mx-auto">
            {pricingPlans.map((plan, idx) => (
              <Card 
                key={idx} 
                className={cn(
                  "shadow-lg relative flex flex-col justify-between p-7 sm:p-8 bg-background border transition-all duration-300 rounded-2xl",
                  plan.popular 
                    ? "border-orange-500 ring-2 ring-orange-500/20 scale-105 z-10 shadow-orange-500/10" 
                    : "border-border"
                )}
              >
                {plan.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-orange-600 text-white text-[11px] font-black uppercase tracking-wider px-4 py-1 rounded-full shadow-md">
                    Mais Popular
                  </span>
                )}

                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-extrabold text-foreground">{plan.name}</h3>
                    <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{plan.description}</p>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black text-foreground">{plan.price}</span>
                    <span className="text-xs font-semibold text-muted-foreground">/ mês</span>
                  </div>

                  <ul className="space-y-3 pt-2">
                    {plan.features.map((feat, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground">
                        <Check className="h-4 w-4 text-orange-600 shrink-0 mt-0.5 font-bold" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-8">
                  <Link href="/signup">
                    <Button 
                      className={cn(
                        "w-full font-bold h-12 text-sm shadow-md rounded-xl",
                        plan.popular 
                          ? "bg-orange-600 hover:bg-orange-700 text-white" 
                          : "border-border text-foreground hover:bg-muted"
                      )} 
                      variant={plan.popular ? "default" : "outline"}
                    >
                      {plan.cta}
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/40 py-12 bg-black text-white text-xs text-neutral-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <G7MenuLogo className="h-7 w-7" />
            <span className="font-black text-base tracking-tight text-white">G7 MENU</span>
            <span>© {new Date().getFullYear()} — Plataforma de Delivery Inteligente.</span>
          </div>

          <div className="flex gap-6">
            <a href="#" className="hover:text-orange-400 transition-colors">Termos de Uso</a>
            <a href="#" className="hover:text-orange-400 transition-colors">Privacidade</a>
            <a href="#" className="hover:text-orange-400 transition-colors">Suporte Sucesso do Cliente</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
