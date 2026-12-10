"use client";

import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/lib/theme";

export function Toaster() {
  const theme = useTheme();
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      gap={10}
      offset={20}
      mobileOffset={12}
      toastOptions={{ unstyled: true, classNames: { toast: "w-full" } }}
    />
  );
}
