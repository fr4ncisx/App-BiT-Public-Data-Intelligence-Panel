import "./globals.css";
import { Geist, Geist_Mono } from "next/font/google";
import React from "react";
import Providers from "../components/Providers";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata = {
  title: "BiT.Intelligence | Panel de inteligencia territorial",
  description: "Consulta indicadores y fuentes de evidencia territorial de Florianópolis.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="bg-[#060606] text-white font-sans antialiased">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
