import React from "react";

interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  size?: "lg" | "xl";
}

export function Heading({ children, className = "", size = "xl", ...rest }: HeadingProps) {
  const base = "font-bold";
  const sizes: Record<string, string> = {
    lg: "text-2xl",
    xl: "text-3xl",
  };

  const classes = `${sizes[size]} ${base} text-slate-900 dark:text-slate-50 ${className}`;

  return (
    <h1 className={classes} {...rest}>
      {children}
    </h1>
  );
}

export default Heading;
