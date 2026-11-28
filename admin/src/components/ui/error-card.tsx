import { AlertCircle } from "lucide-react";
import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ErrorCardProps extends React.HTMLAttributes<HTMLDivElement> {
  error: string;
}

const ErrorCard = React.forwardRef<HTMLDivElement, ErrorCardProps>(
  ({ className, error, ...props }, ref) => (
    <Card
      ref={ref}
      className={cn("border-red-200 dark:border-red-800", className)}
      {...props}
    >
      <CardContent className="pt-6">
        <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p>{error}</p>
        </div>
      </CardContent>
    </Card>
  )
);
ErrorCard.displayName = "ErrorCard";

export { ErrorCard };
