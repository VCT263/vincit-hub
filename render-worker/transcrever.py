import sys, json, numpy as np, soundfile as sf, sherpa_onnx
"""Transcreve um wav de 16 kHz mono com início por token. Uso: python3 transcrever.py <wav> <pasta-do-modelo> <prefixo-saida> [tamanhos=15,25]
O áudio é cortado em pontos de silêncio (nunca no meio de uma palavra) em blocos de até N s."""
wav, modelo = sys.argv[1], sys.argv[2]
r = sherpa_onnx.OfflineRecognizer.from_transducer(
    encoder=f"{modelo}/encoder.int8.onnx", decoder=f"{modelo}/decoder.int8.onnx", joiner=f"{modelo}/joiner.int8.onnx",
    tokens=f"{modelo}/tokens.txt", model_type="nemo_transducer", num_threads=4)
audio, sr = sf.read(wav, dtype="float32")
if audio.ndim > 1: audio = audio.mean(axis=1)

# energia a cada 50 ms; silêncio = abaixo de 15% da mediana por pelo menos 0,3 s
passo = int(sr * 0.05)
n = len(audio) // passo
rms = np.sqrt((audio[: n * passo].reshape(n, passo) ** 2).mean(axis=1))
limiar = max(np.median(rms) * 0.15, 1e-4)
quieto = rms < limiar
pontos = []  # centro de cada silêncio longo, em amostras
i = 0
while i < n:
    if quieto[i]:
        j = i
        while j < n and quieto[j]: j += 1
        if (j - i) * 0.05 >= 0.3: pontos.append(((i + j) // 2) * passo)
        i = j
    else: i += 1

def cortar(maximo):
    cortes, ini = [], 0
    while ini < len(audio):
        if len(audio) - ini <= maximo: cortes.append((ini, len(audio))); break
        candidatos = [p for p in pontos if ini + sr * 3 < p <= ini + maximo]
        fim = candidatos[-1] if candidatos else ini + maximo
        cortes.append((ini, fim)); ini = fim
    return cortes

# O reconhecedor erra coisas diferentes conforme o tamanho do bloco: roda em mais de um tamanho e o montar-job usa a melhor tomada de cada frase
for tam in [int(x) for x in (sys.argv[4] if len(sys.argv) > 4 else "15,25").split(",")]:
    out = []
    for a, b in cortar(tam * sr):
        s = r.create_stream(); s.accept_waveform(sr, audio[a:b]); r.decode_stream(s)
        for tok, t in zip(s.result.tokens, s.result.timestamps):
            out.append({"t": tok, "s": round(a / sr + t, 2)})
    json.dump(out, open(f"{sys.argv[3]}-{tam}.json", "w"), ensure_ascii=False)
    print(f"{tam} s: {len(out)} tokens")
