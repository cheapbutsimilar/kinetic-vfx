import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { engine } from '../engine/engine';
import { drawStrokes } from '../engine/masks';
import { segmentSubject, useSubject } from '../engine/subject';
import { MASK, MASK_LABELS, maskControls, maskValue } from '../fx/params';
import { updateNode } from '../state/graph';
import { saveEntry, useLibrary } from '../state/library';
import { useStore, useT } from '../state/store';
import type { PipeNode, ShaderState } from '../state/types';
import { Btn, Section, Select, Slider, Toggle } from './controls';

function patch(id: string, changes: Partial<ShaderState>) {
  useStore.getState().mutate((d) => updateNode(d, id, (n) =>
    n.shader ? { ...n, shader: { ...n.shader, ...changes } } : n), { fresh: true });
}

function MediaPicker({ id, mediaId }: { id: string; mediaId?: string }) {
  const items = useLibrary((s) => s.items);
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const options = items.filter((i) => i.kind === 'media' && /^(image|video)\//.test(i.mime))
    .map((i) => ({ label: i.name, value: i.id }));
  const missing = mediaId && !options.some((i) => i.value === mediaId);
  return (
    <Section title="Overlay Media">
      <Select label="Layer" value={mediaId ?? ''} options={[
        { label: 'None', value: '' },
        ...(missing ? [{ label: 'Missing media', value: mediaId }] : []),
        ...options,
      ]} onChange={(v) => patch(id, { mediaId: v || undefined })} />
      <input hidden ref={input} type="file" accept="image/*,video/*" aria-label="Upload overlay" onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !/^(image|video)\//.test(file.type)) return;
        const key = await saveEntry({ kind: 'media', name: file.name, size: file.size, mime: file.type }, file);
        if (key) useStore.getState().mutate((d) => updateNode(d, id, (n) =>
          n.shader?.kind === 'overlay' ? { ...n, shader: { ...n.shader, mediaId: key } } : n), { fresh: true });
      }} />
      <Btn onClick={() => input.current?.click()}>+ {t('라이브러리에 추가')}</Btn>
    </Section>
  );
}

function Brush({ id, shader }: { id: string; shader: ShaderState }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLCanvasElement | null>(null);
  const stroke = useRef<number[] | null>(null);
  const width = maskValue(shader.p, 'fxBrush');
  const setWidth = (w: number) => useStore.getState().setShaderParam(id, 'fxBrush', w);
  const clear = () => patch(id, { brush: [] });
  const paint = () => {
    const image = photo.current;
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !image) return;
    ctx.clearRect(0, 0, image.width, image.height);
    ctx.drawImage(image, 0, 0);
    ctx.strokeStyle = 'rgba(215,255,62,0.55)';
    drawStrokes(ctx, shader.brush ?? [], width);
    if (stroke.current) drawStrokes(ctx, [stroke.current], width);
  };
  useEffect(paint, [shader.brush, width]);
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const unit = (v: number) => Math.max(0, Math.min(1, v));
    return [unit((e.clientX - r.left) / r.width), unit((e.clientY - r.top) / r.height)];
  };
  return (
    <>
      <Btn onClick={() => {
        const image = engine.snapshot(1440);
        if (!image) return;
        photo.current = image;
        canvas.current!.width = image.width;
        canvas.current!.height = image.height;
        dialog.current?.showModal();
        paint();
      }}>{t('마스크 그리기')} · {shader.brush?.length ?? 0}</Btn>
      {createPortal(
        <dialog ref={dialog} className="m-auto rounded-xl border border-line bg-s1 p-4 text-fg backdrop:bg-black/75"
          data-flow-ui="" aria-label="Brush mask" onClose={() => { photo.current = null; stroke.current = null; }}>
          <canvas ref={canvas} className="mx-auto max-h-[70vh] max-w-[85vw] cursor-crosshair touch-none"
            onPointerDown={(e) => {
              if (e.button !== 0 || stroke.current) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              stroke.current = point(e);
              paint();
            }}
            onPointerMove={(e) => {
              if (!stroke.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              stroke.current.push(...point(e));
              paint();
            }}
            onPointerUp={(e) => {
              if (!stroke.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              patch(id, { brush: [...(shader.brush ?? []), stroke.current] });
              stroke.current = null;
            }}
            onPointerCancel={() => { stroke.current = null; paint(); }} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <Slider label="Brush Size" min={0.01} max={0.5} value={width} onChange={setWidth} />
            <Btn onClick={clear}>{t('브러시 지우기')}</Btn>
            <Btn variant="accent" onClick={() => dialog.current?.close()}>{t('완료')}</Btn>
          </div>
        </dialog>, document.body)}
    </>
  );
}

export function EffectMask({ node }: { node: PipeNode }) {
  const t = useT();
  const still = useStore((s) => s.source?.kind === 'image');
  const status = useSubject((s) => s.status);
  const st = node.shader!;
  const mode = st.p.fxMask ?? MASK.off;
  const set = (key: string, v: number) => useStore.getState().setShaderParam(node.id, key, v);
  const choose = (next: number) => {
    if (next === MASK.subject) {
      if (!still || !engine.image) return;
      void segmentSubject(engine.image).catch(() => useStore.getState().notify(t('피사체를 분리할 수 없습니다. 다시 시도하세요.')));
    }
    set('fxMask', next);
  };
  return (
    <>
      {st.kind === 'overlay' && <MediaPicker id={node.id} mediaId={st.mediaId} />}
      <Section title="Effect Mask">
        <Select label="Mask Mode" value={mode} options={MASK_LABELS.map((label, value) => ({ label, value }))
          .filter((o) => still || o.value !== MASK.subject || mode === MASK.subject)} onChange={choose} />
        <Btn variant={mode === MASK.subject && still ? 'accent' : 'solid'} disabled={!still || status === 'loading'}
          title={still ? t('피사체 누끼') : t('정지 이미지에서만 사용할 수 있습니다')} onClick={() => choose(MASK.subject)}>
          {status === 'loading' ? t('피사체 분리 중…') : t('피사체 누끼')}
          {mode === MASK.subject && status === 'ready' && ' ✓'}
        </Btn>
        {mode === MASK.subject && !still && <p className="text-xs text-fg3">{t('정지 이미지에서만 사용할 수 있습니다')}</p>}
        {mode === MASK.subject && status === 'error' && <p className="text-xs text-danger">{t('피사체를 분리할 수 없습니다. 다시 시도하세요.')}</p>}
        {maskControls(st.p).map((d) => {
          const value = st.p[d.key] ?? d.def;
          const onChange = (v: number) => set(d.key, v);
          if (d.options) return <Select key={d.key} label={d.label} value={value} onChange={onChange}
            options={d.options.map((label, i) => ({ value: i, label }))} />;
          if (d.toggle) return <Toggle key={d.key} label={d.label} value={!!value} onChange={(v) => onChange(+v)} />;
          return <Slider key={d.key} label={d.label} min={d.min} max={d.max} value={value}
            def={d.def} unit={d.unit} step={d.step} onChange={onChange} />;
        })}
        {mode === MASK.shape && st.p.fxShape === 2 && <Brush id={node.id} shader={st} />}
      </Section>
    </>
  );
}
