// Gráfico de faixa em tempo real (canvas), usado pela simulação e pela bancada ao vivo.
// o: { min, max, ticks, lines: [{v, c}], series: [{c, dash, w}], n (pontos na janela), janela (rótulo) }
import { css } from './shell.js';

export class Strip {
  constructor(cv, o) {
    this.cv = cv; this.o = o; this.n = o.n || 1000;
    this.data = o.series.map(() => new Float32Array(this.n)); this.len = 0; this.head = 0;
  }
  push(v) { for (let k = 0; k < v.length; k++) this.data[k][this.head] = v[k]; this.head = (this.head + 1) % this.n; this.len = Math.min(this.n, this.len + 1); }
  clear() { this.len = 0; this.head = 0; }
  draw(col) {
    const cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const { min, max } = this.o, pl = 38, pr = 4, pt = 5, pb = 14;
    const X = i => pl + (w - pl - pr) * i / (this.n - 1);
    const Y = v => pt + (h - pt - pb) * (1 - (Math.max(min, Math.min(max, v)) - min) / (max - min));
    g.font = '500 10px ' + css('--f-mono'); g.textBaseline = 'middle'; g.textAlign = 'right';
    for (const t of this.o.ticks) {
      g.strokeStyle = col.line; g.lineWidth = 1; g.setLineDash([]);
      g.beginPath(); g.moveTo(pl, Math.round(Y(t)) + .5); g.lineTo(w - pr, Math.round(Y(t)) + .5); g.stroke();
      g.fillStyle = col.muted; g.fillText(String(t).replace('-', '−').replace('.', ','), pl - 5, Y(t));
    }
    for (const L of this.o.lines || []) { g.strokeStyle = col[L.c]; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(pl, Y(L.v)); g.lineTo(w - pr, Y(L.v)); g.stroke(); }
    g.setLineDash([]); g.textAlign = 'left'; g.fillStyle = col.muted; g.fillText(this.o.janela || '−10 s', pl, h - 5); g.textAlign = 'right'; g.fillText('agora', w - pr, h - 5);
    this.o.series.forEach((sr, k) => {
      const d = this.data[k]; g.strokeStyle = col[sr.c]; g.lineWidth = sr.w || 1.6; g.setLineDash(sr.dash || []); g.beginPath();
      for (let j = 0; j < this.len; j++) { const v = d[(this.head - this.len + j + this.n) % this.n], x = X(this.n - this.len + j), y = Y(v); j ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      if (this.len && k === 0) { const v = d[(this.head - 1 + this.n) % this.n]; g.fillStyle = col[sr.c]; g.beginPath(); g.arc(X(this.n - 1), Y(v), 2.8, 0, 6.3); g.fill(); }
    });
    g.setLineDash([]);
  }
}
