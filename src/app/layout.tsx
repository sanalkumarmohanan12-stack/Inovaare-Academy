import type { Metadata } from "next";
import { Source_Sans_3 } from "next/font/google";
import { PRODUCT_NAME } from "@/lib/brand";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: PRODUCT_NAME, template: `%s · ${PRODUCT_NAME}` },
  description: "Instructor-led compliance and product training from Inovaare.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sourceSans.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
