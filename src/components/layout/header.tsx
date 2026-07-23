"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { LogOut, Menu, Settings as SettingsIcon, User } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ModeToggle } from "@/components/layout/mode-toggle";

const pageTitles: Record<string, { title: string; description: string }> = {
  "/dashboard": { title: "dashboard", description: "dashboardDesc" },
  "/inbox": { title: "inbox", description: "inboxDesc" },
  "/notifications": { title: "notifications", description: "notificationsDesc" },
  "/contacts": { title: "contacts", description: "contactsDesc" },
  "/pipelines": { title: "pipelines", description: "pipelinesDesc" },
  "/broadcasts": { title: "broadcasts", description: "broadcastsDesc" },
  "/automations": { title: "automations", description: "automationsDesc" },
  "/settings": { title: "settings", description: "settingsDesc" },
  "/flows": { title: "flows", description: "flowsDesc" },
  "/agents": { title: "aiAgents", description: "agentsDesc" },
};

function getPageMeta(pathname: string): { title: string; description: string } {
  if (pageTitles[pathname]) return pageTitles[pathname];
  const match = Object.entries(pageTitles).find(([path]) =>
    pathname.startsWith(path),
  );
  return match ? match[1] : pageTitles["/dashboard"];
}

interface HeaderProps {
  /** Wired to the shell's drawer state. Used only on mobile — the
   *  hamburger button is hidden on lg+. */
  onOpenSidebar?: () => void;
  brandName?: string;
}

import { useTranslations } from "next-intl";

export function Header({ onOpenSidebar, brandName = "G7 MENU" }: HeaderProps) {
  const t = useTranslations("Header");
  const pathname = usePathname();
  const { profile, signOut } = useAuth();
  const { title: titleKey, description: descKey } = getPageMeta(pathname);

  const initial =
    profile?.full_name?.charAt(0)?.toUpperCase() ??
    profile?.email?.charAt(0)?.toUpperCase() ??
    "U";

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border/60 bg-background/95 backdrop-blur-sm px-5 lg:px-7">
      <div className="flex min-w-0 items-center gap-3">
        {/* Hamburger — mobile only. 44×44 hit target per Apple HIG. */}
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label={t("openMenu")}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
        >
          <Menu className="h-5 w-5 stroke-[1.75]" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold text-foreground leading-tight">
            {t(titleKey as string)}
          </h1>
          <p className="hidden truncate text-xs text-muted-foreground sm:block leading-none mt-0.5">
            {t(descKey as string)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {/* Status Badge Meta WhatsApp Cloud API */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium mr-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>Meta API Oficial</span>
        </div>

        <ModeToggle />

        <div className="h-5 w-px bg-border/60 mx-0.5" />

        <DropdownMenu>
        <DropdownMenuTrigger
          className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-muted/70 focus:bg-muted/70 focus:outline-none data-popup-open:bg-muted/70"
          aria-label={t("openAccountMenu")}
        >
          <Avatar className="size-7 ring-2 ring-border">
            {profile?.avatar_url ? (
              <AvatarImage
                src={profile.avatar_url}
                alt={profile.full_name ?? t("defaultAvatar")}
              />
            ) : null}
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
              {initial}
            </AvatarFallback>
          </Avatar>
          <span className="hidden text-sm font-medium text-foreground sm:inline">
            {profile?.full_name ?? t("defaultUser")}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="min-w-56 bg-popover text-popover-foreground ring-border rounded-xl shadow-lg"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-foreground">
              {profile?.full_name ?? t("defaultUser")}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {profile?.email ?? ""}
            </p>
          </div>
          <DropdownMenuSeparator className="bg-border/60" />
          <DropdownMenuItem
            render={
              <Link
                href="/settings?tab=profile"
                className="text-popover-foreground focus:bg-accent focus:text-accent-foreground"
              />
            }
          >
            <User className="size-4" />
            {t("menuProfile")}
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <Link
                href="/settings?tab=whatsapp"
                className="text-popover-foreground focus:bg-accent focus:text-accent-foreground"
              />
            }
          >
            <SettingsIcon className="size-4" />
            {t("menuSettings")}
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-border/60" />
          <DropdownMenuItem
            onClick={signOut}
            className="text-destructive focus:bg-destructive/5 focus:text-destructive"
          >
            <LogOut className="size-4" />
            {t("menuSignOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
