import * as React from "react";

import { fieldClasses } from "./input";
import { cn } from "@/lib/utils";

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

/** Native select with the shared control look; keeps the platform arrow. */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn(fieldClasses, "h-9 pr-8", className)} {...props} />
));
Select.displayName = "Select";

export { Select };
