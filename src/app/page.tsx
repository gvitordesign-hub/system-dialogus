import React from 'react'
import Link from 'next/link'
import { 
  MessageSquare, 
  Bot, 
  GitBranch, 
  Zap, 
  Users, 
  ArrowRight, 
  CheckCircle2, 
  Check, 
  Layout, 
  Smartphone,
  ShieldCheck
} from 'lucide-react'
import { DialoguLogo } from '@/components/ui/dialogu-logo'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const metadata = {
  title: 'Dialogu — O CRM WhatsApp definitivo para times de alta performance',
  description: 'Conecte sua equipe ao WhatsApp Cloud API, organize leads em pipelines visuais, envie disparos em massa e automatize fluxos com inteligência artificial.',
}

export default function LandingPage() {
  const features = [
    {
      icon: MessageSquare,
      title: "Caixa de Entrada Unificada",
      description: "Centralize todas as conversas do seu time em um único número oficial do WhatsApp. Distribua e atribua chats de forma automática."
    },
    {
      icon: Bot,
      title: "Assistente de IA Integrado",
      description: "Respostas automatizadas em tempo real baseadas no seu banco de dados de conhecimento. Inteligência Artificial com contexto real do seu negócio."
    },
    {
      icon: GitBranch,
      title: "Funil de Vendas Visual",
      description: "Arraste e solte seus contatos entre as etapas de venda do seu pipeline. Tenha controle absoluto do seu funil e da taxa de conversão."
    },
    {
      icon: Zap,
      title: "Campanhas e Disparos",
      description: "Envie mensagens personalizadas em lote utilizando templates oficiais homologados pela Meta, com agendamento e métricas de entrega."
    },
    {
      icon: Layout,
      title: "White-label Sob Medida",
      description: "Personalize a plataforma com a identidade visual da sua marca (logotipo e paleta de cores) para seus colaboradores e franqueados."
    },
    {
      icon: ShieldCheck,
      title: "Arquitetura Multi-tenant",
      description: "Isolamento absoluto de dados (RLS) e segurança a nível empresarial para que as informações da sua empresa estejam sempre protegidas."
    }
  ]

  const pricingPlans = [
    {
      name: "Starter",
      price: "R$ 49",
      description: "Ideal para profissionais liberais e pequenas equipes iniciando no digital.",
      features: [
        "1 Número WhatsApp oficial",
        "Até 500 contatos salvos",
        "Até 3 membros na equipe",
        "5.000 mensagens mensais",
        "Inbox unificada",
        "Funil de vendas",
        "Suporte por e-mail"
      ],
      cta: "Começar Teste",
      popular: false
    },
    {
      name: "Pro",
      price: "R$ 149",
      description: "Para empresas em crescimento que precisam de escala e automação.",
      features: [
        "1 Número WhatsApp oficial",
        "Até 5.000 contatos salvos",
        "Até 10 membros na equipe",
        "50.000 mensagens mensais",
        "Todos os recursos do Starter",
        "Assistente de IA ativo",
        "Envio de transmissões (Broadcasts)",
        "Fluxos de automação",
        "Suporte prioritário"
      ],
      cta: "Assinar Pro",
      popular: true
    },
    {
      name: "Enterprise",
      price: "R$ 299",
      description: "Para grandes marcas que buscam personalização e capacidade massiva.",
      features: [
        "Múltiplos números WhatsApp",
        "Contatos ilimitados",
        "Até 99 membros na equipe",
        "Mensagens ilimitadas",
        "Todos os recursos do Pro",
        "Customização White-label completa",
        "Gerente de conta dedicado",
        "SLA de suporte 24/7"
      ],
      cta: "Falar com Consultor",
      popular: false
    }
  ]

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-violet-500/20 antialiased">
      {/* Navigation */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <DialoguLogo className="h-7 w-7 text-primary" />
            <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
              dialogu.
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Recursos</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">Preços</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-sm font-semibold">
                Entrar
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" className="bg-violet-600 hover:bg-violet-700 text-white font-semibold shadow-sm">
                Criar Conta
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-24 pb-20 overflow-hidden bg-gradient-to-b from-violet-50/40 via-background to-background dark:from-violet-950/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 dark:bg-violet-950/30 dark:text-violet-300 border border-violet-500/10">
            <span className="flex h-1.5 w-1.5 rounded-full bg-violet-600" />
            Lançamento do Dialogu SaaS v1.0
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight max-w-4xl mx-auto leading-[1.1] text-foreground">
            O CRM WhatsApp definitivo para organizar seu comercial e{' '}
            <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
              vender muito mais
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Centralize atendimentos, crie pipelines visuais, envie disparos inteligentes e automatize o suporte com inteligência artificial oficial integrada.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link href="/signup">
              <Button size="lg" className="w-full sm:w-auto bg-violet-600 hover:bg-violet-700 text-white text-base font-bold shadow-md h-12 px-6">
                Testar Grátis por 7 Dias
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <a href="#features">
              <Button variant="outline" size="lg" className="w-full sm:w-auto border-border text-base font-semibold h-12 px-6">
                Ver Recursos
              </Button>
            </a>
          </div>

          {/* Abstract App Mockup Preview */}
          <div className="pt-10 max-w-5xl mx-auto animate-in fade-in duration-700">
            <div className="rounded-xl border border-border/80 bg-muted/30 p-2 shadow-2xl backdrop-blur">
              <div className="rounded-lg border bg-background overflow-hidden aspect-[16/9] flex items-center justify-center relative">
                {/* Visual UI Blocks Mockup */}
                <div className="absolute inset-0 bg-gradient-to-tr from-violet-500/5 to-indigo-500/5" />
                <div className="flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 dark:bg-violet-950 text-violet-600">
                    <Layout className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Caixa de Entrada & Pipelines Visuais</h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto mt-1">
                      Acesse a plataforma de qualquer subdomínio da sua organização e tenha todos os dados organizados de ponta a ponta.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 border-t border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              Tudo o que sua equipe precisa em um só lugar
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
              Elimine o caos das planilhas e das conversas perdidas com recursos focados em conversão.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat, idx) => (
              <Card key={idx} className="shadow-sm hover:shadow-md hover:border-violet-500/20 transition-all duration-200 p-6 flex flex-col gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-950/40 text-violet-600 shrink-0">
                  <feat.icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-snug">{feat.title}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-2 leading-relaxed">{feat.description}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-muted/30 border-t border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              Planos simples e transparentes
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
              Escolha a capacidade ideal para sua operação comercial. Cancele ou altere quando quiser.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3 max-w-5xl mx-auto">
            {pricingPlans.map((plan, idx) => (
              <Card 
                key={idx} 
                className={cn(
                  "shadow-md relative flex flex-col justify-between p-6 sm:p-8 bg-background border transition-all duration-200",
                  plan.popular ? "border-violet-500 ring-1 ring-violet-500/30 scale-105 z-10" : "border-border"
                )}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-violet-600 text-white text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full shadow-sm">
                    Mais Escolhido
                  </span>
                )}

                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-normal">{plan.description}</p>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl sm:text-4xl font-black text-foreground">{plan.price}</span>
                    <span className="text-xs text-muted-foreground">/ mês</span>
                  </div>

                  <ul className="space-y-3 pt-2">
                    {plan.features.map((feat, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground">
                        <Check className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-8">
                  <Link href="/signup">
                    <Button 
                      className={cn(
                        "w-full font-bold h-11 text-sm shadow-sm",
                        plan.popular 
                          ? "bg-violet-600 hover:bg-violet-700 text-white" 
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
      <footer className="border-t border-border/40 py-10 bg-background text-xs text-muted-foreground">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <DialoguLogo className="h-5 w-5 text-muted-foreground" />
            <span className="font-bold text-sm tracking-tight text-foreground">dialogu.</span>
            <span>© {new Date().getFullYear()} — Todos os direitos reservados.</span>
          </div>

          <div className="flex gap-4">
            <a href="#" className="hover:text-foreground transition-colors">Termos de Uso</a>
            <a href="#" className="hover:text-foreground transition-colors">Política de Privacidade</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
