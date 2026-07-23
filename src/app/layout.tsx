import Script from "next/script";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/hooks/use-theme";
import { ThemedToaster } from "@/components/themed-toaster";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_MODE,
  DEFAULT_THEME,
  MODE_STORAGE_KEY,
  MODES,
  STORAGE_KEY,
  THEME_IDS,
} from "@/lib/themes";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#F8FAFC",
  colorScheme: "light dark",
};

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const accountId = headersList.get('x-account-id');
  
  let brandName = "G7 MENU";
  if (accountId) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('account_branding')
      .select('brand_name')
      .eq('account_id', accountId)
      .maybeSingle();
    if (data?.brand_name) {
      brandName = data.brand_name;
    }
  }

  const isDefaultBrand = brandName === "G7 MENU";

  return {
    title: {
      default: isDefaultBrand ? "G7 MENU — Delivery Inteligente com Atendente IA no WhatsApp" : brandName,
      template: `%s — ${brandName}`,
    },
    description: isDefaultBrand
      ? "Plataforma de delivery e cardápio digital com atendente de IA no WhatsApp para restaurantes, pizzarias, hamburguerias e lanchonetes."
      : "Plataforma de delivery com atendente IA no WhatsApp.",
    robots: {
      index: false,
      follow: false,
    },
    icons: {
      icon: [{ url: "/icon" }],
    },
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  // Load branding server-side to prevent FOUS
  const headersList = await headers();
  const accountId = headersList.get('x-account-id');
  
  let branding = null;
  if (accountId) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('account_branding')
      .select('*')
      .eq('account_id', accountId)
      .maybeSingle();
    branding = data;
  }

  const tenantTheme = branding?.accent_theme || DEFAULT_THEME;

  const THEME_BOOT_SCRIPT = `
  (function(){
    var d = document.documentElement;
    try {
      var THEME_KEY = ${JSON.stringify(STORAGE_KEY)};
      var THEME_DEFAULT = ${JSON.stringify(tenantTheme)};
      var THEMES = ${JSON.stringify(THEME_IDS)};
      var savedTheme = localStorage.getItem(THEME_KEY);
      d.dataset.theme = THEMES.indexOf(savedTheme) !== -1 ? savedTheme : THEME_DEFAULT;
  
      var MODE_KEY = ${JSON.stringify(MODE_STORAGE_KEY)};
      var MODE_DEFAULT = ${JSON.stringify(DEFAULT_MODE)};
      var MODES = ${JSON.stringify(MODES)};
      var savedMode = localStorage.getItem(MODE_KEY);
      d.dataset.mode = MODES.indexOf(savedMode) !== -1 ? savedMode : MODE_DEFAULT;
    } catch (_e) {
      d.dataset.theme = ${JSON.stringify(tenantTheme)};
      d.dataset.mode = ${JSON.stringify(DEFAULT_MODE)};
    }
  })();
  `;

  return (
    <html
      lang={locale}
      data-theme={tenantTheme}
      data-mode={DEFAULT_MODE}
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <Script
          id="theme-boot"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }}
        />
      </head>
      <body className="min-h-full bg-background text-foreground font-sans">
        <NextIntlClientProvider messages={messages} locale={locale}>
          <ThemeProvider>
            {children}
            <ThemedToaster />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
