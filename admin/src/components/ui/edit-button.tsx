import { useNavigate } from "@tanstack/react-router";
import { Pencil } from "lucide-react";

import { Button } from "./button";

interface EditButtonProps {
  to: string;
  text?: string;
  className?: string;
}

export function EditButton({ to, text = "Düzenle", className }: EditButtonProps) {
  const navigate = useNavigate();

  return (
    <Button onClick={() => navigate({ to })} variant="outline" size="xs" className={className}>
      <Pencil className="size-3" />
      {text}
    </Button>
  );
}
