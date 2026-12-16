import Link from "next/link";
import { DM_Serif_Display, Hanken_Grotesk } from "next/font/google";

export const metadata = { title: "Painel do Grupo · Palas" };

const serif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--font-pg-serif" });
const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-pg-sans" });

/** Brand System Palas v1.1: osso, grafite, marinho, brasa só em ação, basalto. Painel interno, sem marca de mercado. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${serif.variable} ${sans.variable} relative z-10 min-h-screen`} style={{ background: "#F2EEE6", color: "#3A3F44", fontFamily: "var(--font-pg-sans), system-ui, sans-serif" }}>
      <header style={{ background: "#12161C", color: "#F2EEE6" }}>
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-3 flex items-center justify-between text-sm">
          <span style={{ fontFamily: "var(--font-pg-serif)", fontSize: 18 }}>Painel do Grupo</span>
          <span className="flex items-center gap-4">
            <span className="opacity-70 hidden sm:inline">Interno · uso só do Vinícius · jan a jun/2027, revisão em abril</span>
            <Link href="/" className="underline underline-offset-4">Voltar ao HUB</Link>
          </span>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 md:px-8 py-8">{children}</main>
    </div>
  );
}
