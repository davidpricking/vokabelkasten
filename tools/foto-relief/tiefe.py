import sys, numpy as np, onnxruntime as ort
from PIL import Image
src, out, H = sys.argv[1], sys.argv[2], int(sys.argv[3]); box = tuple(map(int, sys.argv[4:8]))
im = Image.open(src).convert('RGB').crop(box); w, h = im.size; W = round(w * H / h / 14) * 14; H = round(H / 14) * 14
x = np.asarray(im.resize((W, H), Image.BICUBIC), np.float32) / 255
x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype(np.float32)
s = ort.InferenceSession('small.onnx', providers=['CPUExecutionProvider'])
d = s.run(None, {s.get_inputs()[0].name: x})[0][0]; d = (d - d.min()) / (d.max() - d.min()); np.save(out + '.npy', d)
Image.fromarray((d * 255).astype(np.uint8)).save(out + '.png'); print(W, H)
