
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Oak Fees | Oak Business School",
    template: "%s | Oak Fees",
  },
  description:
    "Oak Business School's student fee payment and bursary management portal.",
  openGraph: {
    title: "Oak Fees | Oak Business School",
    description:
      "Oak Business School's student fee payment and bursary management portal.",
    url: "https://oak-fees.vercel.app",
    siteName: "Oak Fees",
    images: [
      {
        url: "https://oak-fees.vercel.app/obs.jpg",
        width: 1200,
        height: 630,
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Oak Fees | Oak Business School",
    description:
      "Oak Business School's student fee payment and bursary management portal.",
    images: ["https://oak-fees.vercel.app/obs.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
