import React from "react";
import "./PrimaryCta.css";

export interface PrimaryCtaProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  asLink?: boolean;
  href?: string;
  icon?: React.ReactNode;
}

export const PrimaryCta: React.FC<PrimaryCtaProps> = ({
  children,
  variant = "primary",
  size = "md",
  className = "",
  asLink,
  href,
  icon,
  ...props
}) => {
  const combinedClass = `primary-cta primary-cta--${variant} primary-cta--${size} ${className}`.trim();

  if (asLink && href) {
    return (
      <a href={href} className={combinedClass} onClick={props.onClick as any}>
        {icon && <span className="primary-cta__icon">{icon}</span>}
        <span>{children}</span>
      </a>
    );
  }

  return (
    <button className={combinedClass} {...props}>
      {icon && <span className="primary-cta__icon">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};

export default PrimaryCta;
