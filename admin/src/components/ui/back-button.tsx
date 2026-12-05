import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  to: string;
  label: string;
}

export function BackButton({ to, label }: BackButtonProps) {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate({ to })}
      className="inline-flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-ink"
    >
      <ArrowLeft className="size-4" />
      {label}
    </button>
  );
}
