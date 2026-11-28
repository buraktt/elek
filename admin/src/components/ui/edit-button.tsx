import { useNavigate } from "@tanstack/react-router";
import { Edit } from "lucide-react";
import { Button } from "./button";

interface EditButtonProps {
  to: string;
  text?: string;
  className?: string;
}

export function EditButton({ to, text = "Edit", className }: EditButtonProps) {
  const navigate = useNavigate();

  return (
    <Button
      onClick={() => navigate({ to })}
      variant="cyan"
      size="xs"
      className={`font-medium ${className || ""}`}
    >
      <Edit className="w-3 h-3" />
      {text}
    </Button>
  );
}
