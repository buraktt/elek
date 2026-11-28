import { CheckCircle } from "lucide-react";
import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SuccessCardProps extends React.HTMLAttributes<HTMLDivElement> {
  success: string;
}

const SuccessCard = React.forwardRef<HTMLDivElement, SuccessCardProps>(
  ({ className, success, ...props }, ref) => (
    <Card
      ref={ref}
      className={cn(
        "border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950",
        className,
      )}
      {...props}
    >
      <CardContent className="pt-6">
        <div className="flex items-center gap-3 text-green-600 dark:text-green-400">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <p>{success}</p>
        </div>
      </CardContent>
    </Card>
  ),
);
SuccessCard.displayName = "SuccessCard";

export { SuccessCard };
