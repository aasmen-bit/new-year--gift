/** Нарисованные кодом цветы. Рисуются один раз в спрайты, дальше только копируются. */
export type FlowerKind = 'lily' | 'blossom' | 'bell' | 'petal';

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  // всегда hex, чтобы оттенок можно было затемнять повторно
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => mix(v).toString(16).padStart(2, '0')).join('');
};

function petal(g: CanvasRenderingContext2D, len: number, wid: number, tip: number) {
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(wid, -len * 0.25, wid * 0.9, -len * 0.7, 0, -len - tip);
  g.bezierCurveTo(-wid * 0.9, -len * 0.7, -wid, -len * 0.25, 0, 0);
  g.closePath();
}

function paintPetal(g: CanvasRenderingContext2D, color: string, len: number, wid: number, tip: number) {
  const fill = g.createLinearGradient(0, 0, 0, -len);
  fill.addColorStop(0, shade(color, -0.1));
  fill.addColorStop(0.55, color);
  fill.addColorStop(1, shade(color, 0.55));
  petal(g, len, wid, tip);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = shade(color, -0.3);
  g.stroke();
}

const dot = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) => {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = c;
  g.fill();
};

export function makeSprite(kind: FlowerKind, color: string, size = 192): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.translate(size / 2, size / 2);
  g.scale(size / 200, size / 200);
  g.lineWidth = 2.2;
  g.lineJoin = g.lineCap = 'round';
  if (kind === 'lily') {
    // три задних и три передних лепестка с прожилками
    [1, 0].forEach((back) => {
      for (let i = 0; i < 3; i++) {
        g.save();
        g.rotate((i * Math.PI * 2) / 3 + (back ? Math.PI / 3 : 0));
        paintPetal(g, back ? shade(color, -0.07) : color, 84, back ? 30 : 41, 12);
        g.beginPath();
        g.moveTo(0, -8);
        g.quadraticCurveTo(3, -42, 0, -76);
        g.strokeStyle = shade(color, -0.2);
        g.stroke();
        if (!back) [[-9, -30], [8, -36], [-4, -46], [10, -24]].forEach(([x, y]) => dot(g, x, y, 2.2, '#a873b8'));
        g.restore();
      }
    });
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + 0.4;
      const x = Math.cos(a) * 34, y = Math.sin(a) * 34;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(x * 0.3 - y * 0.3, y * 0.3 + x * 0.3, x, y);
      g.strokeStyle = '#58a9a4';
      g.stroke();
      dot(g, x, y, 5.5, '#f3b86a');
    }
    dot(g, 0, 0, 8, '#9ed8cf');
  } else if (kind === 'blossom') {
    for (let i = 0; i < 5; i++) {
      g.save();
      g.rotate((i * Math.PI * 2) / 5);
      paintPetal(g, color, 70, 58, -6);
      g.restore();
    }
    dot(g, 0, 0, 17, '#fbe3a9');
    for (let i = 0; i < 6; i++) dot(g, Math.cos(i) * 9, Math.sin(i) * 9, 2.5, '#c98a9f');
  } else if (kind === 'bell') {
    // незабудка с круглыми лепестками
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      dot(g, Math.cos(a) * 36, Math.sin(a) * 36, 26, color);
      g.strokeStyle = shade(color, -0.28);
      g.stroke();
    }
    dot(g, 0, 0, 24, shade(color, 0.6));
    dot(g, 0, 0, 11, '#5bbcb8');
  } else {
    g.translate(0, 70);
    paintPetal(g, color, 140, 58, 4);
  }
  return canvas;
}
