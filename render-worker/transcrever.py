import sys, json, soundfile as sf, sherpa_onnx
wav, modelo = sys.argv[1], sys.argv[2]
r = sherpa_onnx.OfflineRecognizer.from_transducer(
    encoder=f"{modelo}/encoder.int8.onnx", decoder=f"{modelo}/decoder.int8.onnx", joiner=f"{modelo}/joiner.int8.onnx",
    tokens=f"{modelo}/tokens.txt", model_type="nemo_transducer", num_threads=4)
audio, sr = sf.read(wav, dtype="float32")
out = []
# blocos de 30 s para caber na memória; guarda o deslocamento de cada bloco
passo = 30 * sr
for ini in range(0, len(audio), passo):
    s = r.create_stream(); s.accept_waveform(sr, audio[ini:ini+passo]); r.decode_stream(s)
    res = s.result
    for tok, t in zip(res.tokens, res.timestamps):
        out.append({"t": tok, "s": round(ini / sr + t, 2)})
json.dump(out, open(sys.argv[3], "w"), ensure_ascii=False)
print(len(out), "tokens")
