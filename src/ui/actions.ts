// UI 전역 액션 (파일 선택, Inspire 등)
import { engine } from '../engine/engine';
import { saveEntry, useLibrary } from '../state/library';
import { tr } from '../state/i18n';
import { LOOKS, SAMPLE_IMAGES, SAMPLE_VIDEOS, SAMPLES, type Sample } from '../state/presets';
import { ENTRY_LOOK_ID, useStore } from '../state/store';

export function pickFiles(accept: string): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.multiple = true;
  input.onchange = () => {
    const files = Array.from(input.files ?? []);
    void openFiles(files);
  };
  input.click();
}

/** 사용자가 직접 미디어를 올렸는가 — 진입 자동 샘플이 이를 덮어쓰지 않게 한다 */
let userMedia = false;

export async function openFiles(files: File[], remember = true): Promise<void> {
  if (files.length) userMedia = true;
  const owner = useLibrary.getState().owner;
  for (const f of files) {
    if (await engine.loadFile(f) && remember) {
      await saveEntry({ kind: 'media', name: f.name, mime: f.type, size: f.size }, f, false, owner);
    }
  }
}

export const MEDIA_ACCEPT = 'image/png,image/jpeg,image/webp,video/mp4,video/webm,audio/mpeg,audio/wav,.mp3,.wav';
export const AUDIO_ACCEPT = 'audio/mpeg,audio/wav,audio/*,.mp3,.wav';

let inspiring = false;

/** 진입 화면에 바로 까는 대표 샘플 — 프리즘 버스트 60fps 소스 영상 */
export const ENTRY_SAMPLE_FILE = 'v4-prism-burst.mp4';

/** 영상에 어울리는 룩 — 미디어 성격에 맞춰 직접 고른 짝(결정적) */
const VIDEO_LOOK: Record<string, string> = {
  'v1-drift-tokyo.mp4': 'motion-trails',
  'v2-shrine-corridor.mp4': 'ink-sketch',
  'v3-cyber-visor.mp4': 'neon-rim',
  'v4-prism-burst.mp4': ENTRY_LOOK_ID,
};

/**
 * 이미지 34장에 순환 적용하는 룩 — 카테고리를 번갈아 놓아 연속된 두 장이 같은 결로 보이지 않게 한다.
 * (무작위가 아니라 고정 순서: 같은 순서로 돌면 같은 결과가 나온다)
 */
const IMAGE_LOOKS = [
  'swiss-stretch',
  'pixel-mosaic',
  'rain-columns',
  'crosshatch-print',
  'barcode-drift',
  'recon-night',
  'disco-sparkle',
  'sorted-grid',
  'diagonal-print',
  'luminous-ascii',
  'shift-mosaic',
  'punk-tritone',
  'glyph-mosaic',
  'duo-pop',
  'crt-98',
  'chrome-bloom',
  'lego-brick',
  'prism-split',
  'newsprint',
  'chrome-flow',
  'tracker-mono',
  'bayer-1bit',
  'dream-bloom',
  'thermal-trace',
  'riso-pink',
  'glass-blocks',
  'led-wall',
  'liquid-lens',
  'cmyk-press',
  'anamorphic',
  'mandala',
  'vhs-tear',
  'blueprint',
  'stage-bloom',
].filter((id) => LOOKS.some((l) => l.id === id));

interface RotStep {
  file: string;
  look: string;
}

/**
 * Inspire 순환 — 영상 → 이미지 → 영상 → 이미지 ...
 * 진입 영상(v4) 다음에 이미지 한 장, 영상 한 편씩 번갈아 넣고, 영상 4편이 다 나오면
 * 남은 이미지로 끝까지 돈 뒤 처음(v4)으로 돌아간다.
 */
function buildRotation(): RotStep[] {
  const entry = SAMPLE_VIDEOS.find((v) => v.file === ENTRY_SAMPLE_FILE) ?? SAMPLE_VIDEOS[0];
  const videos = SAMPLE_VIDEOS.filter((v) => v !== entry);
  const images = [...SAMPLE_IMAGES];
  const out: RotStep[] = [];
  const lookForImage = (i: number): string => IMAGE_LOOKS[i % IMAGE_LOOKS.length] ?? ENTRY_LOOK_ID;

  if (entry) out.push({ file: entry.file, look: VIDEO_LOOK[entry.file] ?? ENTRY_LOOK_ID });
  let i = 0;
  for (const v of videos) {
    if (i < images.length) out.push({ file: images[i].file, look: lookForImage(i++) });
    out.push({ file: v.file, look: VIDEO_LOOK[v.file] ?? ENTRY_LOOK_ID });
  }
  for (; i < images.length; i++) out.push({ file: images[i].file, look: lookForImage(i) });
  return out;
}

const ROTATION = buildRotation();
let rotationIdx = 0;

/** 수동으로 샘플을 고르면 순환 위치도 그 자리로 맞춘다 */
function syncRotation(file: string): void {
  const idx = ROTATION.findIndex((r) => r.file === file);
  if (idx >= 0) rotationIdx = idx;
}

const findSample = (file: string): Sample | undefined => SAMPLES.find((s) => s.file === file);

/** 샘플(퍼블릭 도메인) 미디어를 스테이지에 올린다 — 이미지·영상 모두 */
async function loadSampleFile(file: string): Promise<void> {
  const s = findSample(file);
  if (!s) return;
  await engine.loadUrl(`./samples/${s.file}`, s.file, { muted: s.kind === 'video' });
}

/** Inspire: 샘플과 룩을 정해진 순서대로 함께 바꾼다 */
export async function inspire(): Promise<void> {
  if (inspiring) return;
  inspiring = true;
  const st = useStore.getState();
  try {
    rotationIdx = (rotationIdx + 1) % ROTATION.length;
    const step = ROTATION[rotationIdx];
    userMedia = true;
    await loadSampleFile(step.file);
    st.applyLook(step.look);
    st.notify(LOOKS.find((l) => l.id === step.look)?.name ?? step.look);
  } catch (e) {
    console.error(e);
    st.notify(tr('샘플을 불러오지 못했습니다', st.lang));
  } finally {
    inspiring = false;
  }
}

export async function loadSample(index: number): Promise<void> {
  const s = SAMPLES[index];
  if (!s) return;
  userMedia = true;
  syncRotation(s.file);
  try {
    await loadSampleFile(s.file);
  } catch (e) {
    console.error(e);
    const st = useStore.getState();
    st.notify(tr('샘플을 불러오지 못했습니다', st.lang));
  }
}

export function fmtTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

// ── 진입 자동 샘플 ──────────────────────────────────────────────────
let entryRun: Promise<void> | null = null;

/**
 * 소스가 없을 때 대표 샘플(영상)을 올려 첫 화면을 바로 살린다(룩은 저장본이 있으면 건드리지 않는다).
 * 여러 번 불려도 한 번만 실행된다.
 */
export function ensureEntryMedia(): Promise<void> {
  if (entryRun) return entryRun;
  if (userMedia || useStore.getState().source) return Promise.resolve();
  entryRun = (async () => {
    // 진입 샘플은 영상 고정 — 저장본이 있어도 사용자가 올린 미디어가 없으면 영상부터 보여 준다
    const s = findSample(ENTRY_SAMPLE_FILE) ?? SAMPLES[0];
    try {
      // 내려받기만 먼저 하고, 그 사이 사용자가 파일을 올렸으면 양보한다(덮어쓰기 방지)
      const res = await fetch(`./samples/${s.file}`);
      if (!res.ok) throw new Error(`fetch ${s.file} ${res.status}`);
      const blob = await res.blob();
      if (userMedia || useStore.getState().source) return;
      syncRotation(s.file);
      const type = blob.type || (s.kind === 'video' ? 'video/mp4' : 'image/jpeg');
      await engine.loadFile(new File([blob], s.file, { type }), { muted: s.kind === 'video' });
    } catch (e) {
      console.error(e);
      entryRun = null;
    }
  })();
  return entryRun;
}
