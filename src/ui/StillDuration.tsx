import { ChevronDown } from 'lucide-react';
import { useRef, useState } from 'react';
import { useStore, useT } from '../state/store';

const presets = [3, 6, 10, 15, 30];

export function StillDuration() {
  const image = useStore((s) => s.source?.kind === 'image');
  const seconds = useStore((s) => s.stillSeconds);
  const audio = useStore((s) => s.audio);
  const ui = useStore((s) => s.ui);
  const t = useT();
  const field = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  if (!image) return null;

  return (
    <div className="inline-flex h-7 shrink-0 items-center rounded-md border border-line bg-s2 text-[11px] text-fg2 focus-within:border-accent">
      <input ref={field} type="text" inputMode="decimal" aria-label={t('이미지 길이 (초)')}
        className="w-14 select-text bg-transparent pl-1 text-right font-mono text-fg outline-none"
        value={draft ?? Number(seconds.toFixed(3))}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const n = Number(draft);
          if (draft?.trim() && Number.isFinite(n)) ui({ stillSeconds: Math.max(0.5, Math.min(180, n)) });
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') setDraft(null);
        }}
        title={t('직접 입력 (0.5~180초)')}
      />
      <span className="px-1">s</span>
      <span className="relative grid h-full w-5 place-items-center">
        <ChevronDown size={12} />
        <select aria-label={t('길이 선택')} className="absolute inset-0 w-full cursor-pointer bg-s2 opacity-0"
          value="" onChange={(e) => {
            if (e.target.value === 'custom') field.current?.focus();
            else ui({ stillSeconds: Number(e.target.value) });
          }}>
          <option value="" disabled>{t('길이 선택')}</option>
          {presets.map((s) => <option key={s} value={s}>{s}s</option>)}
          <option value="custom">{t('직접 입력 (0.5~180초)')}</option>
          {audio && <option value={audio.duration}>{t('오디오에 맞추기')}</option>}
        </select>
      </span>
    </div>
  );
}
