import { CheckCircle } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

interface SuccessCardProps extends React.HTMLAttributes<HTMLDivElement> {
  success: string;
}

/** Inline success row, the positive twin of ErrorCard. */
const SuccessCard = React.forwardRef<HTMLDivElement, SuccessCardProps>(
  ({ className, success, ...props }, ref) => (
    <div
      ref={ref}
      role="status"
      className={cn(
        "flex items-center gap-3 rounded-lg border border-success/30 bg-success-soft px-4 py-3 text-sm text-success",
        className,
      )}
      {...props}
    >
      <CheckCircle className="size-4 shrink-0" />
      <p>{success}</p>
    </div>
  ),
);
SuccessCard.displayName = "SuccessCard";

export { SuccessCard };
