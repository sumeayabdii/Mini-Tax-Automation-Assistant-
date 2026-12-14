import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mini Tax Automation Assistant",
 description: "Compares the standard and itemized deduction for a 2024 return. Synthetic data only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
