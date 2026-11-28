import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { googleToken } from "@/lib/google";
import { noScope } from "@/lib/drive";
import { garantirCaminho, podeEscrever, raizDoUsuario, limparNome, criarEstrutura } from "@/lib/driveEscrita";

export const maxDuration = 60;

/** pastas de um cliente novo no Drive de quem atende (28/11): a marca em Técnico/Marcas/<perfil> e os brutos em Meus conteúdos/Vídeos/<perfil>.
 *  O Banco de mídia já liga esses arquivos ao perfil pelo nome da pasta. */
export async function POST(req: Request) {
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const { perfil } = await req.json().catch(() => ({}));
  const { data: acc } = perfil ? await s.from("ig_accounts").select("name,username").eq("id", perfil).maybeSingle() : { data: null };
  if (!acc) return NextResponse.json({ error: "Perfil não encontrado" }, { status: 404 });
  const auth = await googleToken(s);
  if (!auth) return NextResponse.json({ error: "Conecte o Google em Minha conta para o HUB criar as pastas.", needsScope: true }, { status: 400 });
  if (!(await podeEscrever(auth.token))) return NextResponse.json({ error: "Falta liberar o HUB para organizar o Drive (Minha conta › Google › Conectar de novo).", needsScope: true }, { status: 400 });
  try {
    const raiz = await raizDoUsuario(s, auth.token, user.id);
    await criarEstrutura(auth.token, raiz.id);
    const nome = limparNome(acc.name || acc.username);
    const marca = await garantirCaminho(auth.token, raiz.id, ["Técnico", "Marcas", nome]);
    await garantirCaminho(auth.token, raiz.id, ["Meus conteúdos", "Vídeos", nome]);
    return NextResponse.json({ ok: true, raiz: raiz.nome, pasta: `https://drive.google.com/drive/folders/${marca}` });
  } catch (e: any) {
    return NextResponse.json({ error: e.message, needsScope: e.res ? noScope(e.res) : false }, { status: 400 });
  }
}
