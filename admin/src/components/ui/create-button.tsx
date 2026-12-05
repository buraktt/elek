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
    <Button onClick={() => navigate({ to })} className={className}>
      <Plus className="size-4" />
      {text}
    </Button>
  );
}
