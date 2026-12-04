// Gráficos simples em canvas: linhas, pontos, eixos log, contornos. Segue as cores do tema.
import { css } from './shell.js';

const COLORS = () => ({
  ink: css('--ink'), muted: css('--muted'), line: css('--line'), surface: css('--surface'),
  accent: css('--accent'), trace: css('--trace'), trace2: css('--trace2'), ok: css('--ok'), warn: css('--warn'), crit: css('--crit'),
});
const tickFmt = v => {
  const a = Math.abs(v);
  let s = a === 0 ? '0' : a >= 1000 || a < 0.01 ? v.toExponential(0) : a >= 10 ? v.toFixed(0) : a >= 1 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(2);
  return s.replace('.', ',').replace('-', '−');
};
function niceTicks(a, b, n = 5) {
  const span = b - a; if (!(span > 0)) return [a];
  const step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => s >= step0) || mag * 10;
  const out = []; for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

/**
 * plot(canvas, {x:[a,b], y:[a,b], xlog, ylog, xlabel, ylabel, series:[{x,y,c,w,dash,pts}], hlines:[{v,c}], vlines, marks:[{x,y,c,shape}], equal})
 */
export function plot(cv, o) {
  const C = COLORS();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const pl = 48, pr = 10, pt = 10, pb = o.xlabel ? 34 : 22;
  let [x0, x1] = o.x, [y0, y1] = o.y;
  const lx = v => o.xlog ? Math.log10(v) : v, ly = v => o.ylog ? Math.log10(v) : v;
  if (o.equal) { // mesma escala nos dois eixos (mapa de polos)
    const sx = (x1 - x0) / (w - pl - pr), sy = (y1 - y0) / (h - pt - pb), s = Math.max(sx, sy);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    x0 = cx - s * (w - pl - pr) / 2; x1 = cx + s * (w - pl - pr) / 2; y0 = cy - s * (h - pt - pb) / 2; y1 = cy + s * (h - pt - pb) / 2;
  }
  const X = v => pl + (w - pl - pr) * (lx(v) - lx(x0)) / (lx(x1) - lx(x0));
  const Y = v => pt + (h - pt - pb) * (1 - (ly(v) - ly(y0)) / (ly(y1) - ly(y0)));
  g.font = '500 10px ' + css('--f-mono'); g.textBaseline = 'middle';
  // grade
  const xt = o.xlog ? decades(x0, x1) : niceTicks(x0, x1, Math.max(3, Math.round((w - pl) / 90)));
  const yt = o.ylog ? decades(y0, y1) : niceTicks(y0, y1, Math.max(3, Math.round((h - pb) / 46)));
  g.strokeStyle = C.line; g.lineWidth = 1;
  g.textAlign = 'right'; g.fillStyle = C.muted;
  // casas decimais pelo passo da grade (evita rótulos repetidos como 1,1 e 1,1)
  const dec = t => (t.length > 1 ? Math.max(0, Math.min(4, -Math.floor(Math.log10(Math.abs(t[1] - t[0])) + 1e-9))) : 0);
  const fx = o.xlog ? tickFmt : (d => v => (Math.abs(v) >= 1000 ? tickFmt(v) : v.toFixed(d).replace('.', ',').replace('-', '−')))(dec(xt));
  const fy = o.ylog ? tickFmt : (d => v => (Math.abs(v) >= 1000 ? tickFmt(v) : v.toFixed(d).replace('.', ',').replace('-', '−')))(dec(yt));
  for (const t of yt) { const y = Math.round(Y(t)) + .5; g.beginPath(); g.moveTo(pl, y); g.lineTo(w - pr, y); g.stroke(); g.fillText(fy(t), pl - 6, y); }
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (const t of xt) { const x = Math.round(X(t)) + .5; g.beginPath(); g.moveTo(x, pt); g.lineTo(x, h - pb); g.stroke(); g.fillText(fx(t), x, h - pb + 5); }
  if (o.xlabel) { g.fillText(o.xlabel, pl + (w - pl - pr) / 2, h - 13); }
  if (o.ylabel) { g.save(); g.translate(11, pt + (h - pt - pb) / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText(o.ylabel, 0, 0); g.restore(); }
  // eixos zero
  g.strokeStyle = C.muted; g.lineWidth = 1;
  if (!o.ylog && y0 < 0 && y1 > 0) { g.beginPath(); g.moveTo(pl, Y(0)); g.lineTo(w - pr, Y(0)); g.stroke(); }
  if (!o.xlog && x0 < 0 && x1 > 0 && o.vzero !== false) { g.beginPath(); g.moveTo(X(0), pt); g.lineTo(X(0), h - pb); g.stroke(); }
  g.save(); g.beginPath(); g.rect(pl, pt, w - pl - pr, h - pt - pb); g.clip();
  if (o.fill) for (const f of o.fill) { g.fillStyle = f.c; g.globalAlpha = f.a || 0.12; g.fillRect(X(f.x0), Y(f.y1), X(f.x1) - X(f.x0), Y(f.y0) - Y(f.y1)); g.globalAlpha = 1; }
  for (const L of o.hlines || []) { g.strokeStyle = C[L.c] || L.c; g.setLineDash(L.dash || [4, 3]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(pl, Y(L.v)); g.lineTo(w - pr, Y(L.v)); g.stroke(); }
  for (const L of o.vlines || []) { g.strokeStyle = C[L.c] || L.c; g.setLineDash(L.dash || [4, 3]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(L.v), pt); g.lineTo(X(L.v), h - pb); g.stroke(); }
  g.setLineDash([]);
  for (const s of o.series || []) {
    g.strokeStyle = C[s.c] || s.c; g.lineWidth = s.w || 1.8; g.setLineDash(s.dash || []); g.globalAlpha = s.a || 1;
    g.beginPath(); let pen = false;
    for (let i = 0; i < s.x.length; i++) {
      const xv = s.x[i], yv = s.y[i];
      if (!isFinite(yv) || !isFinite(xv) || (o.ylog && yv <= 0)) { pen = false; continue; }
      const px = X(xv), py = Y(yv);
      if (!pen || (s.wrap && i && Math.abs(s.y[i] - s.y[i - 1]) > s.wrap)) { g.moveTo(px, py); pen = true; } else g.lineTo(px, py);
    }
    g.stroke(); g.globalAlpha = 1;
  }
  g.setLineDash([]);
  for (const m of o.marks || []) {
    const px = X(m.x), py = Y(m.y), r = m.r || 5; g.strokeStyle = C[m.c] || m.c; g.fillStyle = C[m.c] || m.c; g.lineWidth = 2;
    if (m.shape === 'x') { g.beginPath(); g.moveTo(px - r, py - r); g.lineTo(px + r, py + r); g.moveTo(px + r, py - r); g.lineTo(px - r, py + r); g.stroke(); }
    else if (m.shape === 'o') { g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke(); }
    else { g.beginPath(); g.arc(px, py, r * 0.7, 0, 7); g.fill(); }
    if (m.label) { g.fillStyle = C.ink; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(m.label, px + r + 3, py - 2); }
  }
  g.restore();
  return { X, Y };
}
function decades(a, b) { const out = []; for (let e = Math.floor(Math.log10(a)); e <= Math.ceil(Math.log10(b)); e++) { const v = Math.pow(10, e); if (v >= a * 0.999 && v <= b * 1.001) out.push(v); } return out; }

// redesenha quando o canvas muda de tamanho
export function autoplot(cv, draw) {
  let raf = 0; const go = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  new ResizeObserver(go).observe(cv); go(); return go;
}
