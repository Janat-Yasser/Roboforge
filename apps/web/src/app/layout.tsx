// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/lib/toast";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "RoboForge — design, wire and program robots", template: "%s · RoboForge" },
  description: "Build robots visually: pick parts, wire them, see your robot in 3D, program its behavior and generate real firmware and ROS 2 code.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
