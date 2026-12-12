// U²-NetP (320², NCHW). WASM과 모델은 이 워커가 만들어질 때만 로드한다.
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import model from '@rmbg/model-u2netp/u2netp.onnx?url';
import mjs from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url';
import wasm from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';

env.wasm.numThreads = 1;
env.wasm.wasmPaths = { mjs: new URL(mjs, self.location.href).href, wasm: new URL(wasm, self.location.href).href };

self.onmessage = async ({ data }: MessageEvent<ImageData>) => {
  try {
    const n = data.width * data.height;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      rgb[i] = (data.data[i * 4] / 255 - 0.485) / 0.229;
      rgb[n + i] = (data.data[i * 4 + 1] / 255 - 0.456) / 0.224;
      rgb[2 * n + i] = (data.data[i * 4 + 2] / 255 - 0.406) / 0.225;
    }
    const session = await InferenceSession.create(model, { executionProviders: ['wasm'] });
    const input = new Tensor('float32', rgb, [1, 3, data.height, data.width]);
    const first = session.outputNames[0];
    const result = await session.run({ [session.inputNames[0]]: input }, [first]);
    const confidence = result[first].data as Float32Array;
    const mask = new Uint8Array(n);
    for (let i = 0; i < n; i++) mask[i] = Math.round(255 * Math.max(0, Math.min(1, confidence[i])));
    self.postMessage(mask, { transfer: [mask.buffer] });
  } catch (error) {
    self.postMessage(String(error));
  }
};
