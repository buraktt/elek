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
  Smartphone,
  Users,
  Vote,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/contexts/AuthContext";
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
  const { user, logout } = useAuth();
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
        aria-label="Open menu"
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
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          <NavItem to="/" label="Home" icon={Home} onNavigate={close} />
          <NavItem to="/users" label="Users" icon={Users} onNavigate={close} />
          <NavItem to="/identities" label="Identities" icon={Shield} nested onNavigate={close} />
          <NavItem
            to="/device-tokens"
            label="Device Tokens"
            icon={Smartphone}
            nested
            onNavigate={close}
          />
          <NavItem
            to="/refresh-tokens"
            label="Refresh Tokens"
            icon={Key}
            nested
            onNavigate={close}
          />
          <NavItem to="/votes" label="Votes" icon={Vote} nested onNavigate={close} />
          <NavItem to="/followings" label="Followings" icon={Heart} nested onNavigate={close} />
          <NavItem to="/categories" label="Categories" icon={FolderOpen} onNavigate={close} />
          <NavItem to="/questions" label="Questions" icon={HelpCircle} onNavigate={close} />
          <NavItem
            to="/moderate-transfer"
            label="Moderate"
            icon={Search}
            nested
            onNavigate={close}
          />
          <NavItem to="/chats" label="Chats" icon={MessageCircle} onNavigate={close} />
        </nav>

        {user && (
          <div className="flex items-center gap-1 border-t border-line p-3">
            <Button
              variant="link"
              onClick={() => {
                close();
                navigate({ to: "/change-password" } as never);
              }}
              className="min-w-0 flex-1 justify-start overflow-hidden text-sm"
              title="Change password"
            >
              {user.name}
            </Button>
            <ThemeToggle />
            <Button
              onClick={handleLogout}
              variant="ghost"
              size="icon"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={18} />
            </Button>
          </div>
        )}
      </aside>
    </>
  );
}
