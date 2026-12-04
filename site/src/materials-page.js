// Página de materiais: planilha ao vivo, lista do projeto, componentes, ligações e equipe.
import { mountShell, $, $$ } from './shell.js';
import { PARTS, COMPRAS, TEAM, LIGACOES, LIGACOES_FORA } from './data.js';
import { loadSheet, reloadSheet, summary, statusOf, brl, money } from './sheet.js';
mountShell();

let SHEET = null, fSt = 'all', fQ = '';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chip = st => st === 'ok' ? '<span class="chip ok">Comprado</span>' : st === 'warn' ? '<span class="chip warn">Registrado</span>' : '<span class="chip mute">Pendente</span>';

function renderSheet() {
  const rows = SHEET.rows.filter(r => (fSt === 'all' || r.state === fSt) && (!fQ || r.name.toLowerCase().includes(fQ)));
  $('#sheet-body').innerHTML = rows.map(r => {
    let host = ''; if (r.link) { try { host = new URL(r.link).hostname.replace('www.', ''); } catch { host = 'link'; } }
    return `<tr><td>${esc(r.name)}</td><td class="num">${esc(r.qty) || '<span class="muted">—</span>'}</td><td>${chip(r.state)}</td><td>${esc(r.buyer) || '<span class="muted">—</span>'}</td><td class="num">${esc(r.price) || '<span class="muted">—</span>'}</td><td class="num">${esc(r.ship) || '<span class="muted">—</span>'}</td><td>${r.link && /^https?:/.test(r.link) ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(host)} ↗</a>` : '<span class="muted">—</span>'}</td></tr>`;
  }).join('') || '<tr><td colspan="7" class="muted">Nada com esse filtro.</td></tr>';
  const s = summary(SHEET.rows);
  $('#sheet-body').insertAdjacentHTML('beforeend', `<tr><td><b>Total</b></td><td></td><td></td><td></td><td class="num"><b>${brl(s.total)}</b></td><td class="num">${brl(s.ship)}</td><td></td></tr>`);
}
function renderSummary() {
  const s = summary(SHEET.rows);
  $('#s-bought').textContent = `${s.bought} de ${s.n}`;
  $('#s-prog').style.width = (s.bought / s.n * 100) + '%';
  $('#s-total').textContent = brl(s.total);
  $('#s-ship').textContent = `frete ${brl(s.ship)} · ${SHEET.rows.filter(r => r.state === 'mute').length} itens sem compra`;
  const who = Object.entries(s.byBuyer).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...who.map(w => w[1]));
  $('#s-who').innerHTML = who.map(([n, v]) => `<div class="b"><span>${esc(n)}</span><div class="t"><i style="width:${v / mx * 100}%"></i></div><b>${brl(v)}</b></div>`).join('') || '<span class="muted">ninguém registrou compra</span>';
  const live = SHEET.live;
  $('#srcline').className = 'srcline ' + (live ? 'live' : 'snap');
  $('#srctxt').textContent = live ? `ao vivo do Google Sheets · lida às ${SHEET.when.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : `sem conexão com o Google Sheets (${SHEET.error}) · mostrando a cópia de ${SHEET.when}`;
}
function renderParts(filter = 'all') {
  $('#parts').innerHTML = Object.entries(PARTS).filter(([, p]) => filter === 'all' || p.group === filter).map(([k, p]) => {
    const r = SHEET && statusOf(SHEET.rows, p.match);
    const st = r ? r.state : 'mute';
    return `<article class="pcard"><header><h4>${p.name}</h4><span class="q">× ${p.qty}</span></header><p>${p.spec}</p>` +
      (r ? `<p class="mono" style="font-size:.74rem">planilha: ${esc(r.name)}${r.price ? ' · ' + esc(r.price) : ''}${r.buyer ? ' · ' + esc(r.buyer) : ''}</p>` : '<p class="mono" style="font-size:.74rem">não está na planilha</p>') +
      `<footer>${chip(st)}<a class="see" href="simulacao.html#parte=${k}" style="text-decoration:none">Ver no 3D</a></footer></article>`;
  }).join('');
}
function renderCompras() {
  $('#tbl-compras tbody').innerHTML = COMPRAS.map(c => {
    const r = SHEET && statusOf(SHEET.rows, c.re);
    return `<tr><td class="muted">${c.g}</td><td><b>${esc(c.n)}</b></td><td class="num mono">${c.q}</td><td class="muted">${esc(c.d)}</td><td>${r ? chip(r.state) : '<span class="muted">—</span>'}</td></tr>`;
  }).join('');
}
const ALIM = [
  ['IBT-2 (conector de 8 pinos)', '3V3', 'entradas aceitam 3,3 V direto'],
  ['MPU6050 (GY-521)', '3V3', 'AD0 em GND ou solto (endereço 0x68); INT não é usado'],
  ['Sensores ópticos (2×)', '3V3', 'saída D0; A0 sem ligar'],
  ['Black Pill', 'USB-C', 'do notebook: energia e telemetria; nada no pino 5V'],
  ['ST-Link V2', 'GND · DIO · CLK', 'gravação; o 3V3 do ST-Link só com o USB-C desligado'],
];
async function renderLigacoes() {
  const D = await fetch('/dados/projeto.json').then(r => r.json());
  $('#tbl-pinos tbody').innerHTML = D.pinagem.map(p => `<tr><td class="mono"><b>${p.pino}</b></td><td>${esc(p.funcao)}</td><td class="muted">${esc(p.obs)}</td></tr>`).join('');
  $('#tbl-alim tbody').innerHTML = ALIM.map(([a, b, c]) => `<tr><td><b>${a}</b></td><td class="mono">${b}</td><td class="muted">${c}</td></tr>`).join('');
}
function renderProtoboard() {
  let g0 = '';
  $('#tbl-proto tbody').innerHTML = LIGACOES.map(([g, t, de, para]) => {
    const grupo = g !== g0 ? g : ''; g0 = g;
    return `<tr><td class="mono"><b>${t}</b></td><td class="muted">${grupo}</td><td>${esc(de)}</td><td>${esc(para)}</td></tr>`;
  }).join('');
  $('#tbl-fora tbody').innerHTML = LIGACOES_FORA.map(([a, b, c]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td><td class="muted">${esc(c)}</td></tr>`).join('');
}
function renderTeam() {
  const s = SHEET ? summary(SHEET.rows) : { byBuyer: {} };
  $('#team').innerHTML = TEAM.map(n => {
    const ini = n.split(' ').map(w => w[0]).slice(0, 2).join('');
    const items = SHEET ? SHEET.rows.filter(r => r.buyer === n).length : 0;
    return `<div class="member"><div class="av" aria-hidden="true">${ini}</div><div><b>${n}</b></div><span>${items ? `${items} ${items > 1 ? 'itens' : 'item'} · ${brl(s.byBuyer[n] || 0)}` : 'nenhuma compra registrada'}</span></div>`;
  }).join('');
}

async function load(force) {
  SHEET = await (force ? reloadSheet() : loadSheet());
  renderSummary(); renderSheet(); renderParts($('#seg-parts [aria-pressed="true"]').dataset.v); renderCompras(); renderTeam();
}
$('#q').addEventListener('input', e => { fQ = e.target.value.trim().toLowerCase(); if (SHEET) renderSheet(); });
$$('#seg-st button').forEach(b => b.addEventListener('click', () => { fSt = b.dataset.v; $$('#seg-st button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderSheet(); }));
$$('#seg-parts button').forEach(b => b.addEventListener('click', () => { $$('#seg-parts button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderParts(b.dataset.v); }));
$('#b-reload').addEventListener('click', () => { $('#srctxt').textContent = 'lendo a planilha…'; load(true); });
renderCompras(); renderParts(); renderTeam(); renderLigacoes(); renderProtoboard();
load(false);
