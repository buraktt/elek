import { useNavigate } from "@tanstack/react-router";
import { Edit } from "lucide-react";

interface EditButtonProps {
  to: string;
  text?: string;
  className?: string;
}

export function EditButton({ to, text = "Edit", className }: EditButtonProps) {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate({ to })}
      className={`inline-flex items-center gap-2 px-3 py-1 rounded text-xs font-medium bg-cyan-100 dark:bg-cyan-900 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-200 dark:hover:bg-cyan-800 transition-colors cursor-pointer ${className || ""}`}
    >
      <Edit className="w-3 h-3" />
      {text}
    </button>
  );
}
