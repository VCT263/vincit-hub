import { brandVideoKit } from "./brandPrompt";
import { vocabularioDeGrafia } from "./regrasMarca";

/**
 * Kit de estilo ligado à marca do Design (marca.data.kit_id = kit.id): as cores e a fonte dos títulos
 * vêm sempre da marca, ao vivo. O kit guarda só o jeito de editar (legenda, câmera, lettering, regras).
 * Assim não existe cópia que fica velha quando a marca muda.
 */
export type MarcaRow = { id: string; title?: string; data: any; grafia?: string[] };

export function kitComMarca<T extends { id?: string; data?: any }>(kit: T, marca?: MarcaRow | null): T & { marca?: { id: string; title?: string } } {
  if (!marca?.data) return kit;
  const v = brandVideoKit(marca.data);
  const data = kit.data || {};
  return {
    ...kit,
    // a grafia do perfil ligado à marca (briefing › Metas & regras) entra no vocabulário da legenda; as linhas do kit continuam valendo
    data: { ...data, cores: { ...(data.cores || {}), ...v.cores }, fontes: { ...(data.fontes || {}), titulo: v.fontes.titulo }, vocabulario: juntarVocab(data.vocabulario, vocabularioDeGrafia(marca.grafia)) },
    marca: { id: marca.id, title: marca.title },
  };
}

/** marcas do Design por id de kit */
export async function marcasPorKit(sb: any): Promise<Map<string, MarcaRow>> {
  const { data } = await sb.from("design_projects").select("id,title,data").eq("kind", "marca").is("archived_at", null).not("data->>kit_id", "is", null);
  const marcas = ((data as any[]) || []) as MarcaRow[];
  // grafia do perfil de cada marca, para o vocabulário da legenda
  const pids = [...new Set(marcas.map((m) => m.data?.perfil_id).filter(Boolean))];
  if (pids.length) {
    const { data: accs } = await sb.from("ig_accounts").select("id,briefing").in("id", pids);
    const g = new Map(((accs as any[]) || []).map((a) => [a.id, a.briefing?.grafia]));
    for (const m of marcas) m.grafia = g.get(m.data?.perfil_id) || undefined;
  }
  return new Map(marcas.map((m) => [m.data.kit_id, m]));
}

/** aplica a marca ligada em uma lista de kits */
export async function kitsComMarca<T extends { id?: string; data?: any }>(sb: any, kits: T[]): Promise<(T & { marca?: { id: string; title?: string } })[]> {
  if (!kits.length) return kits;
  const m = await marcasPorKit(sb);
  return kits.map((k) => kitComMarca(k, k.id ? m.get(k.id) : null));
}

/** junta o vocabulário do kit com a grafia da marca, sem repetir a mesma palavra errada */
function juntarVocab(kit?: string, marca?: string) {
  const linhas = [...(kit || "").split("\n"), ...(marca || "").split("\n")].map((l) => l.trim()).filter(Boolean);
  const vistos = new Set<string>();
  return linhas.filter((l) => { const k = l.split("=")[0].trim().toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; }).join("\n") || undefined;
}
