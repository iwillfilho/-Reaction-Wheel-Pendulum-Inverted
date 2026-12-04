// Lê a planilha do grupo direto do Google Sheets (CSV público pelo link de compartilhamento).
// Se a rede ou o Google falharem, usa a cópia de data.js.
import { SHEET_CSV, SHEET_SNAPSHOT, SHEET_SNAPSHOT_DATE } from './data.js';

function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

export const money = s => {
  if (!s) return 0;
  const v = parseFloat(String(s).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
  return isFinite(v) ? v : 0;
};

function normalize(raw) {
  // acha o cabeçalho "Componente" e lê até a linha TOTAL
  // (o gviz junta as linhas de título e o cabeçalho numa célula só)
  const h = raw.findIndex(r => /componente$/i.test((r[0] || '').trim()) || /^valor/i.test((r[1] || '').trim()));
  const body = h >= 0 ? raw.slice(h + 1) : raw;
  const rows = [];
  for (const r of body) {
    const name = (r[0] || '').trim();
    if (!name) continue;
    if (/^total/i.test(name) || /^observa/i.test(name)) break;
    const [, price = '', ship = '', link = '', qty = '', buyer = '', status = ''] = r.map(x => (x || '').trim());
    const bought = /comprad/i.test(status);
    rows.push({ name, price, ship, link, qty, buyer, status, state: bought ? 'ok' : (price || buyer) ? 'warn' : 'mute' });
  }
  return rows;
}

let cache = null;
export function loadSheet() {
  if (cache) return cache;
  cache = (async () => {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(SHEET_CSV, { signal: ctl.signal, cache: 'no-store' });
      clearTimeout(to);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rows = normalize(parseCSV(await r.text()));
      if (rows.length < 5) throw new Error('planilha vazia');
      return { rows, live: true, when: new Date() };
    } catch (e) {
      const rows = normalize([['Componente'], ...SHEET_SNAPSHOT]);
      return { rows, live: false, when: SHEET_SNAPSHOT_DATE, error: String(e.message || e) };
    }
  })();
  return cache;
}

export function reloadSheet() { cache = null; return loadSheet(); }

export function statusOf(rows, re) {
  if (!re) return null;
  const hits = rows.filter(r => re.test(r.name));
  if (!hits.length) return null;
  return hits.find(r => r.state === 'ok') || hits.find(r => r.state === 'warn') || hits[0];
}

export function summary(rows) {
  const total = rows.reduce((s, r) => s + money(r.price), 0);
  const ship = rows.reduce((s, r) => s + money(r.ship), 0);
  const bought = rows.filter(r => r.state === 'ok').length;
  const byBuyer = {};
  for (const r of rows) if (r.buyer) byBuyer[r.buyer] = (byBuyer[r.buyer] || 0) + money(r.price);
  return { total, ship, bought, n: rows.length, byBuyer };
}
export const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
