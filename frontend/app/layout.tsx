import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "InsightVault AI — Document Intelligence",
  description:
    "Upload documents, retrieve grounded answers with source citations, powered by RAG and local LLMs.",
  openGraph: {
    title: "InsightVault AI",
    description:
      "Private document intelligence for upload, retrieval, and grounded answers.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#1a6b52",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
