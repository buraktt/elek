import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "./button";

interface CreateButtonProps {
  text: string;
  to: string;
  className?: string;
}

export function CreateButton({ text, to, className }: CreateButtonProps) {
  const navigate = useNavigate();

  return (
    <Button
      onClick={() => navigate({ to })}
      className={`bg-cyan-600 hover:bg-cyan-700 text-white flex items-center gap-2 ${className || ""}`}
    >
      <Plus className="w-4 h-4" />
      {text}
    </Button>
  );
}
