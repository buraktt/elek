import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  to: string;
  label: string;
}

export function BackButton({ to, label }: BackButtonProps) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => navigate({ to })}
        className="flex items-center gap-2 text-cyan-600 hover:text-cyan-500 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        {label}
      </button>
    </div>
  );
}
