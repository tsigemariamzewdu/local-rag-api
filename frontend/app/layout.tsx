import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RAG Portfolio",
  description: "Upload documents and query them with a RAG backend.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
