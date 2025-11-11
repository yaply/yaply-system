import "./globals.css";
import type { Metadata } from "next";
import { ThemeProvider } from './embed/comments/context/ThemeContext'; 
import { Geist, Geist_Mono } from "next/font/google";
import { Roboto } from "next/font/google";
import { Inter } from "next/font/google"; 
import Script from "next/script";


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const robotoSans = Roboto({ // 2. Define Roboto
  weight: ["400", "500", "700"], // Choose the weights you need
  subsets: ["latin"],
  variable: "--font-roboto-sans", // Assign a CSS variable
  display: 'swap', // Recommended for font display strategy
});

const inter = Inter({ // 2. Define Inter
  subsets: ["latin"],
  variable: "--font-inter", // Assign a CSS variable for Inter
  display: 'swap',
  // Add weights if you need specific ones, e.g., weight: ["400", "700"]
});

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
        className={`${geistSans.variable} ${robotoSans.variable} ${geistMono.variable} ${inter.variable} antialiased`}
      >
        <ThemeProvider>
          {children}
          
        </ThemeProvider>
      </body>
    </html>
  );
}
