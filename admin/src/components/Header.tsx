import { Link, useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/contexts/AuthContext";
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
import { useState } from "react";

export default function Header() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setIsOpen(false);
    navigate({ to: "/login" });
  };

  return (
    <>
      {/* Mobile menu button (fixed) - replaces the removed top bar menu button */}
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 rounded-lg transition-colors lg:hidden fixed top-4 left-4 z-50 text-gray-900 bg-white hover:bg-gray-100 dark:text-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
        aria-label="Open menu"
      >
        <Menu size={24} />
      </button>

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-white text-gray-900 dark:bg-gray-950 dark:text-gray-100 shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800 lg:hidden">
          <h2 className="text-xl font-bold">Navigation</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 rounded-lg transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Close menu"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <Link
            to="/"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-2 lg:mb-2"
            activeProps={{
              className:
                "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-2",
            }}
          >
            <Home size={20} />
            <span className="font-medium">Home</span>
          </Link>

          <div>
            <Link
              to="/users"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 p-3 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-2"
              activeProps={{
                className:
                  "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-2",
              }}
            >
              <Users size={20} />
              <span className="font-medium">Users</span>
            </Link>

            {/* Grouped links under Users */}
            <div className="ml-8 mt-1">
              <Link
                to="/identities"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-1"
                activeProps={{
                  className:
                    "flex items-center gap-3 p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-1",
                }}
              >
                <Shield size={18} />
                <span className="text-sm">Identities</span>
              </Link>

              <Link
                to="/device-tokens"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-1"
                activeProps={{
                  className:
                    "flex items-center gap-3 p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-1",
                }}
              >
                <Smartphone size={18} />
                <span className="text-sm">Device Tokens</span>
              </Link>

              <Link
                to="/refresh-tokens"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-2"
                activeProps={{
                  className:
                    "flex items-center gap-3 p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-2",
                }}
              >
                <Key size={18} />
                <span className="text-sm">Refresh Tokens</span>
              </Link>

              <Link
                to={"/votes" as any}
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-1"
                activeProps={{
                  className:
                    "flex items-center gap-3 p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-1",
                }}
              >
                <Vote size={18} />
                <span className="text-sm">Votes</span>
              </Link>

              <Link
                to="/followings"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-1"
                activeProps={{
                  className:
                    "flex items-center gap-3 p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-1",
                }}
              >
                <Heart size={18} />
                <span className="text-sm">Followings</span>
              </Link>
            </div>
          </div>

          <Link
            to="/categories"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-2",
            }}
          >
            <FolderOpen size={20} />
            <span className="font-medium">Categories</span>
          </Link>

          <Link
            to="/questions"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-2",
            }}
          >
            <HelpCircle size={20} />
            <span className="font-medium">Questions</span>
          </Link>
          <div className="ml-8 mt-1">
            <Link
              to="/moderate-transfer"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 p-3 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-2"
              activeProps={{
                className:
                  "flex items-center gap-3 p-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-1",
              }}
            >
              <Search size={18} />
              <span className="text-sm">Moderate</span>
            </Link>
          </div>

          <Link
            to="/chats"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                "flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 dark:bg-cyan-500 dark:hover:bg-cyan-600 transition-colors mb-2",
            }}
          >
            <MessageCircle size={20} />
            <span className="font-medium">Chats</span>
          </Link>
        </nav>

        {/* User info & logout at bottom of sidebar */}
        {user && (
          <div className="p-4 border-t border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between">
              <Button
                variant={"link"}
                onClick={() => {
                  setIsOpen(false);
                  // cast to any because generated route types may not include this custom route yet
                  navigate({ to: "/change-password" } as any);
                }}
                className="text-sm text-left"
                title="Change password"
              >
                {user.name}
              </Button>
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <Button
                  onClick={handleLogout}
                  variant="ghost"
                  size="icon"
                  title="Logout"
                  aria-label="Logout"
                >
                  <LogOut size={20} />
                </Button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
