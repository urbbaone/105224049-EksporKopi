import type { Metadata } from "next";
import "../globals.css";

export const metadata: Metadata = {
  title: "Autentikasi · Nusantara Coffee Export",
};

export default function AuthRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="h-full">
      <body className="min-h-full bg-white text-neutral-900 antialiased">
        {children}
      </body>
    </html>
  );
}
