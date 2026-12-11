import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MyShop — Shop Tools",
  description: "Simple tools for your shop."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}