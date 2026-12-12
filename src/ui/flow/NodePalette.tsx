import { useT } from '../../state/store';
import { Badge, category } from './Category';
import { catalog, NODE_MIME } from './nodeCatalog';

export function NodePalette() {
  const t = useT();
  return (
    <div className="kx-scroll min-h-0 flex-1 px-3 pb-5">
      <p className="px-1 pt-2 text-[11px] text-fg3">{t('클릭 또는 빈 곳에 드롭하면 미연결 노드가 됩니다. 와이어에 놓거나 +를 눌러 연결하세요.')}</p>
      <button type="button" className="mt-2 flex w-full items-center gap-2 rounded-lg p-2 text-xs text-fg hover:bg-s2"
        onClick={() => window.dispatchEvent(new CustomEvent('fract:add-node', { detail: 'lfo' }))}>
        <Badge name="Signal" compact /> LFO / Signal <span className="ml-auto text-fg3">Focus</span>
      </button>
      {catalog().map((group) => (
        <section key={group.id}>
          <h3 className="kx-label px-1 pb-1 pt-4">{group.label}</h3>
          {group.entries.map(({ key, label, blurb, spec }) => (
            <button key={key} draggable type="button" title={blurb}
              className="group flex w-full cursor-grab items-center gap-2.5 rounded-lg p-2 text-left hover:bg-s2 active:cursor-grabbing"
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'copy';
                e.dataTransfer.setData(NODE_MIME, key);
              }}
              onClick={() => {
                window.dispatchEvent(new CustomEvent('fract:add-node', { detail: key }));
              }}
            >
              <Badge name={category(spec)} compact />
              <span className="min-w-0">
                <span className="block truncate text-xs text-fg">{label}</span>
                <span className="mt-0.5 block truncate text-[11px] text-fg3">{blurb}</span>
              </span>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
