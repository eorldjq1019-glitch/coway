import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "bg-[color:var(--btn-default-bg,#a5561e)] text-[color:var(--btn-default-fg,#ffffff)] hover:bg-[color:var(--btn-default-hover,#8c4718)] shadow-xs",
        destructive:
          "bg-[#dc2626] text-white hover:bg-[#b91c1c] border border-[#b91c1c] shadow-xs",
        outline:
          "border border-[color:var(--btn-outline-border,#d6c7b8)] bg-[color:var(--btn-outline-bg,#ffffff)] text-[color:var(--btn-outline-fg,#3e322a)] hover:bg-[color:var(--btn-outline-hover,#f7ede3)] hover:text-[color:var(--btn-outline-hover-fg,#2a201a)] shadow-xs",
        secondary:
          "bg-[color:var(--btn-secondary-bg,#e8ebfa)] text-[color:var(--btn-secondary-fg,#3f55ab)] hover:bg-[color:var(--btn-secondary-hover,#d8e0f7)] border border-[color:var(--btn-secondary-border,#c9d2f2)]",
        ghost:
          // 다크 관리자 셸에서 #4a382c는 1.55:1로 읽히지 않는다. 테마 변수를 따르게 한다.
          "text-[color:var(--admin-text-main,#4a382c)] hover:bg-[#f3e9df] hover:text-[#4a382c]",
        link: "text-[#d46f3a] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
