// 월드 좌표 SVG 와이어 레이어: 이미지 체인(베지어) + 신호→파라미터(색 점선) + 드래그 중 미리보기.
// 좌표는 포트 DOM(data-anchor)을 측정해 path 의 d 속성만 직접 바꾼다(리렌더 없음).
import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { anchorIn, anchorOut, type ImgEdge, type ModEdge } from './graphModel';
import { useFlow, wirePath } from './controller';

const STYLE = `
@keyframes fx-flow-dash { to { stroke-dashoffset: -22; } }
.fx-mod { animation: fx-flow-dash 0.9s linear infinite; }
@media (prefers-reduced-motion: reduce) { .fx-mod { animation: none; } }
`;

export const Wires = memo(function Wires({ edges, mods }: { edges: ImgEdge[]; mods: ModEdge[] }) {
  const ctl = useFlow();
  const paths = useRef(new Map<string, SVGPathElement>());
  const groups = useRef(new Map<string, SVGGElement>());
  const preview = useRef<SVGPathElement>(null);
  const list = useRef({ edges, mods });
  list.current = { edges, mods };

  useEffect(() => {
    const redraw = () => {
      const A = ctl.anchors();
      const { edges: es, mods: ms } = list.current;
      for (const e of es) {
        const group = groups.current.get(e.id);
        const a = A.get(anchorOut(e.from));
        const b = A.get(anchorIn(e.to));
        if (!group) continue;
        group.style.display = a && b ? '' : 'none';
        if (!a || !b) continue;
        const d = wirePath(a, b);
        group.querySelectorAll('path').forEach((path) => path.setAttribute('d', d));
        group.querySelector('g')?.setAttribute('transform', `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`);
      }
      for (const m of ms) {
        const el = paths.current.get(`m:${m.id}`);
        const a = A.get(m.from);
        const b = A.get(m.to);
        if (!el) continue;
        if (a && b) el.setAttribute('d', wirePath(a, b));
        else el.removeAttribute('d');
      }
    };
    ctl.onWires = redraw;
    ctl.setPreview = (d, color, dashed) => {
      const p = preview.current;
      if (!p) return;
      if (!d) {
        p.style.display = 'none';
        return;
      }
      p.style.display = '';
      p.setAttribute('d', d);
      p.setAttribute('stroke', color ?? '#d7ff3e');
      p.setAttribute('stroke-dasharray', dashed ? '6 5' : '');
    };
    return () => {
      ctl.onWires = null;
      ctl.setPreview = () => undefined;
    };
  }, [ctl]);

  // 그래프가 바뀌면(카드 추가·삭제·이동 커밋) 다음 프레임에 다시 측정한다
  useLayoutEffect(() => {
    ctl.schedule();
  });

  const ref = (id: string) => (el: SVGPathElement | null) => {
    if (el) paths.current.set(id, el);
    else paths.current.delete(id);
  };

  return (
    <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden="true" data-flow-wires="">
      <style>{STYLE}</style>
      {edges.map((e) => (
        <g key={e.id} data-wire-from={e.from} data-wire-to={e.to}
          ref={(el) => { if (el) groups.current.set(e.id, el); else groups.current.delete(e.id); }}
          className="group pointer-events-auto cursor-pointer">
          <title>Insert on wire</title>
          <path fill="none" stroke="transparent" strokeWidth={18} vectorEffect="non-scaling-stroke" />
          <path fill="none" stroke={e.color} strokeWidth={e.dim ? 1.25 : 1.75}
            strokeOpacity={e.dim ? 0.35 : 1} strokeDasharray={e.dim ? '5 6' : undefined}
            className="group-hover:stroke-accent" />
          <g className="text-fg2 group-hover:text-accent">
            <circle r="16" fill="#18181b" stroke="currentColor" />
            <line pointerEvents="none" x1="-7" x2="7" stroke="currentColor" strokeWidth="2" />
            <line pointerEvents="none" y1="-7" y2="7" stroke="currentColor" strokeWidth="2" />
          </g>
        </g>
      ))}
      {mods.map((m) => (
        <path key={m.id} ref={ref(`m:${m.id}`)} className="fx-mod" fill="none" stroke={m.color} strokeWidth={1.5} strokeDasharray="6 5" strokeLinecap="round" />
      ))}
      <path ref={preview} fill="none" strokeWidth={2} strokeLinecap="round" style={{ display: 'none' }} />
    </svg>
  );
});
