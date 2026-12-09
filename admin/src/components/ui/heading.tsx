import React from "react";

import { cn } from "@/lib/utils";

interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  size?: "lg" | "xl";
}

/** The one page title: large, tight, no decoration. */
export function Heading({ children, className, size = "xl", ...rest }: HeadingProps) {
  const sizes: Record<string, string> = {
    lg: "text-2xl",
    xl: "text-2xl sm:text-3xl",
  };

  return (
    <h1 className={cn("font-semibold tracking-tight text-ink", sizes[size], className)} {...rest}>
      {children}
    </h1>
  );
}

export default Heading;
