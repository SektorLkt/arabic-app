import { useEffect, useRef } from 'preact/hooks';

/** Finger/mouse drawing surface for handwriting practice. */
export function DrawPad() {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.clientWidth * ratio;
    c.height = c.clientHeight * ratio;
    const ctx = c.getContext?.('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = getComputedStyle(c).color || '#1c2925';
  }, []);

  const pos = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const ctx = () => ref.current?.getContext?.('2d') ?? null;

  return (
    <div>
      <canvas ref={ref} class="drawpad" aria-label="Поле для письма"
        onPointerDown={(e) => { drawing.current = true; const [x, y] = pos(e); ctx()?.beginPath(); ctx()?.moveTo(x, y); }}
        onPointerMove={(e) => { if (!drawing.current) return; const [x, y] = pos(e); ctx()?.lineTo(x, y); ctx()?.stroke(); }}
        onPointerUp={() => { drawing.current = false; }}
        onPointerLeave={() => { drawing.current = false; }} />
      <button type="button" class="link-btn" onClick={() => { const c = ref.current; if (c) ctx()?.clearRect(0, 0, c.width, c.height); }}>
        Очистить
      </button>
    </div>
  );
}
