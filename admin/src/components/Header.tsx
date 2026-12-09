import { Link, useNavigate } from "@tanstack/react-router";
import {
  FolderOpen,
  Heart,
  HelpCircle,
  Home,
  Key,
  LogOut,
  Menu,
  MessageCircle,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  UserCog,
  Users,
  Vote,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/contexts/AuthContext";
import { PERMISSION } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface NavItemProps {
  to: string;
  label: string;
  icon: LucideIcon;
  nested?: boolean;
  onNavigate: () => void;
}

/**
 * One sidebar row. The active row is a soft accent tint, never a solid block,
 * so the sidebar stays quiet and only one row looks selected.
 */
function NavItem({ to, label, icon: Icon, nested = false, onNavigate }: NavItemProps) {
  return (
    <Link
      to={to as never}
      onClick={onNavigate}
      activeOptions={{ exact: to === "/" }}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        nested && "ml-6 py-1.5",
      )}
      activeProps={{ className: "bg-accent-soft font-medium text-accent-ink" }}
      inactiveProps={{ className: "text-ink-soft hover:bg-surface-muted hover:text-ink" }}
    >
      <Icon className={nested ? "size-4" : "size-[18px]"} />
      <span className={nested ? undefined : "font-medium"}>{label}</span>
    </Link>
  );
}

export default function Header() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();

  const close = () => setIsOpen(false);

  const handleLogout = () => {
    logout();
    close();
    navigate({ to: "/login" });
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed left-3 top-3 z-50 rounded-lg border border-line bg-surface p-2 text-ink lg:hidden"
        aria-label="Menüyü aç"
      >
        <Menu size={20} />
      </button>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-line bg-surface transition-transform duration-200",
          isOpen ? "translate-x-0" : "-translate-x-full",
          "lg:translate-x-0",
        )}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
          <span className="text-sm font-semibold">Menu</span>
          <button
            onClick={close}
            className="rounded-lg p-1.5 text-ink-soft hover:bg-surface-muted hover:text-ink"
            aria-label="Menüyü kapat"
          >
            <X size={20} />
          </button>
        </div>

        {/* A row only appears when the account holds the permission of its page,
            so the sidebar mirrors what the API allows. */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {can(PERMISSION.statisticsRead) && (
            <NavItem to="/" label="Ana Sayfa" icon={Home} onNavigate={close} />
          )}
          {can(PERMISSION.usersRead) && (
            <NavItem to="/users" label="Kullanıcılar" icon={Users} onNavigate={close} />
          )}
          {can(PERMISSION.identitiesRead) && (
            <NavItem to="/identities" label="Kimlikler" icon={Shield} nested onNavigate={close} />
          )}
          {can(PERMISSION.deviceTokensRead) && (
            <NavItem
              to="/device-tokens"
              label="Cihaz Jetonları"
              icon={Smartphone}
              nested
              onNavigate={close}
            />
          )}
          {can(PERMISSION.refreshTokensRead) && (
            <NavItem
              to="/refresh-tokens"
              label="Yenileme Jetonları"
              icon={Key}
              nested
              onNavigate={close}
            />
          )}
          {can(PERMISSION.votesRead) && (
            <NavItem to="/votes" label="Cevaplar" icon={Vote} nested onNavigate={close} />
          )}
          {can(PERMISSION.followingsRead) && (
            <NavItem to="/followings" label="Takipler" icon={Heart} nested onNavigate={close} />
          )}
          {can(PERMISSION.categoriesRead) && (
            <NavItem to="/categories" label="Kategoriler" icon={FolderOpen} onNavigate={close} />
          )}
          {can(PERMISSION.questionsRead) && (
            <NavItem to="/questions" label="Sorular" icon={HelpCircle} onNavigate={close} />
          )}
          {can(PERMISSION.questionsModerate) && (
            <NavItem
              to="/moderate-transfer"
              label="Moderasyon"
              icon={Search}
              nested
              onNavigate={close}
            />
          )}
          {can(PERMISSION.chatsRead) && (
            <NavItem to="/chats" label="Sohbetler" icon={MessageCircle} onNavigate={close} />
          )}

          <div className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-ink-faint">
            Yönetim
          </div>
          {can(PERMISSION.adminUsersRead) && (
            <NavItem
              to="/admin-users"
              label="Yönetici Kullanıcılar"
              icon={UserCog}
              onNavigate={close}
            />
          )}
          <NavItem to="/roles" label="Roller ve İzinler" icon={ShieldCheck} onNavigate={close} />
        </nav>

        {user && (
          <div className="flex items-center gap-1 border-t border-line p-3">
            <div className="min-w-0 flex-1">
              <Button
                variant="link"
                onClick={() => {
                  close();
                  navigate({ to: "/change-password" } as never);
                }}
                className="block h-auto w-full min-w-0 justify-start overflow-hidden p-0 text-sm"
                title="Parolayı değiştir"
              >
                {user.name}
              </Button>
              <div className="mt-1 flex flex-wrap gap-1">
                {user.roles.map((role) => (
                  <Badge key={role} variant="accent">
                    {role}
                  </Badge>
                ))}
              </div>
            </div>
            <ThemeToggle />
            <Button
              onClick={handleLogout}
              variant="ghost"
              size="icon"
              title="Çıkış Yap"
              aria-label="Çıkış Yap"
            >
              <LogOut size={18} />
            </Button>
          </div>
        )}
      </aside>
    </>
  );
}
