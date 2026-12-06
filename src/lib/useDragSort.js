import { useState } from 'react';

/**
 * Reordenação por arrastar e soltar (HTML5). Se o item arrastado estiver
 * selecionado, todos os selecionados se movem juntos.
 */
export function useDragSort(items, setItems, { selected = new Set(), getId = (x) => x.id } = {}) {
  const [dragIds, setDragIds] = useState(null);
  const [drop, setDrop] = useState(null); // { id, after }

  const bind = (item) => {
    const id = getId(item);
    return {
      draggable: true,
      onDragStart: (e) => {
        const ids = selected.has(id) ? items.map(getId).filter((x) => selected.has(x)) : [id];
        setDragIds(ids);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
      },
      onDragOver: (e) => {
        if (!dragIds) return;
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        const after = e.clientX > r.left + r.width / 2;
        if (!drop || drop.id !== id || drop.after !== after) setDrop({ id, after });
      },
      onDrop: (e) => {
        e.preventDefault();
        if (!dragIds || !drop) return;
        const moving = new Set(dragIds);
        if (moving.has(drop.id)) {
          setDragIds(null);
          setDrop(null);
          return;
        }
        const moved = items.filter((x) => moving.has(getId(x)));
        const rest = items.filter((x) => !moving.has(getId(x)));
        let idx = rest.findIndex((x) => getId(x) === drop.id);
        if (drop.after) idx += 1;
        setItems([...rest.slice(0, idx), ...moved, ...rest.slice(idx)]);
        setDragIds(null);
        setDrop(null);
      },
      onDragEnd: () => {
        setDragIds(null);
        setDrop(null);
      },
    };
  };

  const classFor = (item) => {
    const id = getId(item);
    let c = '';
    if (dragIds?.includes(id)) c += ' dragging';
    if (drop?.id === id) c += drop.after ? ' drop-after' : ' drop-before';
    return c;
  };

  return { bind, classFor };
}

export function moveItem(list, index, delta) {
  const to = index + delta;
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [it] = copy.splice(index, 1);
  copy.splice(to, 0, it);
  return copy;
}
