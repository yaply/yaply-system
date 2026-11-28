import "./globals.css";
import type { Metadata } from "next";
import { ThemeProvider } from './embed/comments/context/ThemeContext'; 
import Script from "next/script";

export const metadata: Metadata = {
  title: "Yaply",
  description: "Engage your audience with Yaply comments.",
  icons: {
    icon: '/YaplyIcon_White_PNG.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1887801841386955"
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
      </head>
      <body
        className="antialiased"
      >
        <ThemeProvider>
          {children}
          
        </ThemeProvider>
      </body>
    </html>
  );
}
