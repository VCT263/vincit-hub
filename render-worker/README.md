# Render do Reel em servidor

Monta o Reel a partir do bruto e de um `job.json`, sem navegador aberto e sem o chat: composição HTML + GSAP (a mesma linguagem do `composicao-v3` da ISYS), quadros por Playwright (Chrome) e montagem por FFmpeg.

```
cd render-worker && npm ci
node render.mjs exemplo/job-teste.json saida.mp4            # render completo
node render.mjs exemplo/job-teste.json saida.mp4 --quadros=300  # só os 300 primeiros (teste rápido)
```

Requer `ffmpeg` no PATH e Chrome/Chromium (`CHROME_PATH`, ou `/usr/bin/google-chrome`). Medido em 4 CPUs: cerca de 13 quadros/s, ou seja, um Reel de 50 s (1.500 quadros) em uns 2 minutos.

## Contrato do job (todos os tempos de saída, em segundos, depois do corte)

| Campo | O que é |
|---|---|
| `fonte` | vídeo bruto (caminho absoluto ou relativo ao job) |
| `trechos` | `[{de, ate}]` em segundos do bruto; viram o corte, na ordem |
| `marca.cores` | `fundo`, `tinta`, `cor`, `sombra` ("r,g,b"); `marca.logo` é o SVG da logo |
| `gancho` | `{kicker, l1, l2, fim}` abertura animada (opcional) |
| `titulos` | `[{start, end, partes:[{t, i?}], regua?}]` letterings de uma linha no alto |
| `telas` | `[{start, end, palavras:[{t, at, hot?}]}]` legenda dinâmica; `hot` usa o cartão da marca |
| `cartao` | `{start, end, kicker, itens:[{n, texto, sub?, at}]}` cartão-etiqueta (opcional) |
| `fim` | `{duracao, kicker, l1, l2, info:[[{t, b?}]], cta}` cartão final |
| `sons` | `[{arquivo, at, vol}]` efeitos da paleta (`public/sons/marcas/<marca>`) |
| `viradas`, `logoJanelas`, `sombra` | opcionais; têm padrão (viradas a cada 3 cortes, logo fora do gancho e dos títulos) |

O áudio sai da fala do bruto (cortes com fade de 20 ms), mais os efeitos, normalizado em -14 LUFS.

## O que este passo não faz ainda
Escolha dos trechos pelo roteiro, transcrição com tempo por palavra, conferência de números e datas, e envio do bruto pela tela do Editor ficam nas etapas 1b, 2 e 4. O `job-teste.json` usa texto e logo de mentira, só para provar o pipeline.

## Etapa 2: do bruto ao job (transcrição, trechos e fatos)

```
# 1) transcrever (Python; modelo parakeet-tdt-0.6b-v3 int8 do sherpa-onnx, baixado dos releases do GitHub)
python3 transcrever.py bruto16k.wav <pasta-do-modelo> tokens.json
# 2) montar o job: escolhe a última tomada boa de cada frase do roteiro e confere os fatos do card
node montar-job.mjs tokens.json exemplo/briefing-sorteio-isys.json job.json --duracao=231.9
# 3) renderizar
node render.mjs job.json saida.mp4
```

- `trechos.mjs`: para cada frase do roteiro acha todas as tomadas na fala (comparação aproximada, aceita palavra do roteiro não dita) e fica com a última completa e sem erro de fato. A legenda usa o texto do roteiro, com a grafia da marca, no tempo da fala.
- Fatos: `fatos: [{contexto: "terceira", numero: 200}]`. Se a fala diz outro número depois do contexto, a frase sai do corte e o `relatorio.json` pede regravação.
- Limite: o reconhecedor dá só o início de cada palavra; o fim é estimado. Os efeitos de som e os destaques vêm do briefing.

## Etapa 3: o HUB monta sozinho (executar-job.mjs)
Com o job da fila sem trechos, `executar-job.mjs` faz: baixa o bruto, lê o card (`content_ideas`), o kit (`av_style_kits`) e a marca do Design (logotipo em `design_projects.data.logotype.svg`, ligada ao perfil do card por `data.perfil_id`), transcreve, escolhe as tomadas, renderiza e devolve o mp4 ao Storage. Os avisos (frases fora do corte por fato errado, lacunas `{{...}}`, número que o card não tem, sons que a paleta não tem) ficam em `av_render_jobs.job.relatorio` e aparecem no Editor.

- `kit.mjs`: cores do kit (fundo, texto, destaque) e sons da paleta (`regras.paleta_som.acoes`, volume = ganho x 0,75).
- `briefing-do-card.mjs`: frases da coluna Fala da tabela Roteiro; números autorizados (fala, texto na tela e legenda). O desenho da peça vem de `tech_brief.render` do card: `fim` (obrigatório), `cartao`, `gancho`, `titulos`, `destaques`, `apelidos`, `grafia`, `fusoes`, `fatos`, `sons` (ver `exemplo/briefing-sorteio-isys.json`). Sem `fim` o job termina em erro dizendo o que falta.
- Testado contra um servidor simulado do banco com o bruto da ISYS (4 min 28 s no total, 51 s de vídeo). Não testado: leitura real do banco e o workflow no GitHub.
