import { AlertCircle } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

interface ErrorCardProps extends React.HTMLAttributes<HTMLDivElement> {
  error: string;
}

/** Inline error row: one tinted panel, no nested card. */
const ErrorCard = React.forwardRef<HTMLDivElement, ErrorCardProps>(
  ({ className, error, ...props }, ref) => (
    <div
      ref={ref}
      role="alert"
      className={cn(
        "flex items-center gap-3 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger",
        className,
      )}
      {...props}
    >
      <AlertCircle className="size-4 shrink-0" />
      <p>{error}</p>
    </div>
  ),
);
ErrorCard.displayName = "ErrorCard";

export { ErrorCard };
