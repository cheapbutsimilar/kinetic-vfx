import { useT } from '../../state/store';
import { Badge, category } from './Category';
import { catalog, NODE_MIME } from './nodeCatalog';

export function NodePalette() {
  const t = useT();
  return (
    <div className="kx-scroll min-h-0 flex-1 px-3 pb-5">
      <p className="px-1 pt-2 text-[11px] text-fg3">{t('캔버스로 드래그하거나 눌러서 추가')}</p>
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
