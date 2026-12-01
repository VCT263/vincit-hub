import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Poppins, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { brandCss } from "@/lib/brand";
import { BrandProvider, type Brand } from "@/components/BrandContext";
import RegisterSW from "@/components/RegisterSW";
import ClaudeQueueBanner from "@/components/ClaudeQueueBanner";
import ExclusaoHost from "@/components/lixeira/ExclusaoHost";
import Tour from "@/components/ajuda/Tour";
import Compacto from "@/components/Compacto";
import { scriptCompacto } from "@/lib/compacto";

// VINCIT Brand System v1: Bodoni Moda 700 nos títulos (sem o eixo opsz), Poppins no texto, JetBrains Mono no kicker
const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni", weight: ["400", "700"], style: ["normal"] });
const poppins = Poppins({ subsets: ["latin"], variable: "--font-poppins", weight: ["400", "500", "600", "700"] });
const jet = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jet" });

export const metadata: Metadata = {
  title: "VINCIT HUB",
  description: "Central de sistemas da VINCIT",
  applicationName: "VINCIT HUB",
  appleWebApp: { capable: true, title: "VINCIT", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#000000" };

async function myBrand(): Promise<Brand> {
  try {
    const s = await createClient();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return {};
    const { data } = await s.from("profiles").select("brand_color,brand_logo_url,brand_name").eq("id", user.id).maybeSingle();
    return { color: data?.brand_color, logo: data?.brand_logo_url, name: data?.brand_name };
  } catch { return {}; }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const brand = await myBrand();
  const css = brandCss(brand.color);
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${bodoni.variable} ${poppins.variable} ${jet.variable}`}>
      <body className="grain min-h-screen">
        <script dangerouslySetInnerHTML={{ __html: scriptCompacto }} />
        {css && <style id="brand-theme" dangerouslySetInnerHTML={{ __html: css }} />}
        <BrandProvider value={brand}>{children}</BrandProvider>
        <RegisterSW />
        <ClaudeQueueBanner />
        <ExclusaoHost />
        <Tour />
        <Compacto />
      </body>
    </html>
  );
}
