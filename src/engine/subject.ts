import { create } from 'zustand';
import { allNodes } from '../state/graph';
import type { Doc } from '../state/types';
import { MASK } from '../fx/params';

export const SUBJECT_SIZE = 320;
export const useSubject = create<{
  status: 'idle' | 'loading' | 'ready' | 'error';
  mask: Uint8Array | null;
}>(() => ({ status: 'idle', mask: null }));

// 소스 교체 시 워커와 결과를 함께 버린다. 여러 카드와 내보내기가 같은 요청을 공유한다.
let job: Promise<void> | undefined;
let cancel: (() => void) | undefined;

export function resetSubject() {
  cancel?.();
  job = undefined;
  useSubject.setState({ status: 'idle', mask: null });
}

export function wantsSubject(doc: Doc): boolean {
  return allNodes(doc).some((n) => n.enabled && n.shader?.p.fxMask === MASK.subject) ||
    (doc.markersEnabled && doc.markers.some((m) => m.look.pipeline.some((n) => n.enabled && n.shader?.p.fxMask === MASK.subject)));
}

export function segmentSubject(image: ImageBitmap) {
  if (job) return job;
  useSubject.setState({ status: 'loading' });
  job = new Promise<void>((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SUBJECT_SIZE;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0, SUBJECT_SIZE, SUBJECT_SIZE);
    const pixels = ctx.getImageData(0, 0, SUBJECT_SIZE, SUBJECT_SIZE);
    const worker = new Worker(new URL('./subject.worker.ts', import.meta.url), { type: 'module' });
    const stop = () => {
      worker.terminate();
      cancel = undefined;
    };
    cancel = () => { stop(); resolve(); };
    worker.onerror = (event) => {
      stop();
      reject(new Error(event.message));
    };
    worker.onmessage = ({ data }: MessageEvent<Uint8Array | string>) => {
      stop();
      if (typeof data === 'string') return reject(new Error(data));
      useSubject.setState({ status: 'ready', mask: data });
      resolve();
    };
    worker.postMessage(pixels, [pixels.data.buffer]);
  }).catch((error) => {
    job = undefined;
    useSubject.setState({ status: 'error' });
    throw error;
  });
  return job;
}
