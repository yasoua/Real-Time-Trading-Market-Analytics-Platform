import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "TradePro Trading Platform",
  description: "Professional trading platform with real-time signals, charting, and strategy analysis",
  generator: "Next.js",
  authors: [{ name: "TradePro Team" }],
  keywords: ["trading", "crypto", "signals", "technical analysis", "charting"],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
