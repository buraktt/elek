import * as React from "react";

import { fieldClasses } from "./input";
import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(fieldClasses, "min-h-24 py-2", className)} {...props} />
  ),
);
Textarea.displayName = "Textarea";

export { Textarea };
