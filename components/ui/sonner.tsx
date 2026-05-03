"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--success-bg": "color-mix(in srgb, var(--brand-blue-strong) 10%, white)",
          "--success-text": "var(--brand-blue-strong)",
          "--success-border": "color-mix(in srgb, var(--brand-blue-strong) 30%, white)",
          "--error-bg": "color-mix(in srgb, var(--destructive) 10%, white)",
          "--error-text": "var(--destructive)",
          "--error-border": "color-mix(in srgb, var(--destructive) 30%, white)",
          "--warning-bg": "color-mix(in srgb, var(--brand-orange) 12%, white)",
          "--warning-text": "oklch(0.371 0 0)",
          "--warning-border": "color-mix(in srgb, var(--brand-orange) 35%, white)",
          "--info-bg": "color-mix(in srgb, var(--brand-purple-strong) 10%, white)",
          "--info-text": "var(--brand-purple-strong)",
          "--info-border": "color-mix(in srgb, var(--brand-purple-strong) 30%, white)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
