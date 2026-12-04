// Página do CAD: montagem 3D do repositório, pilha do pivô, peças impressas e fixadores.
import { mountShell, $, $$, nf, fmt, onThemeChange } from './shell.js';
import { criarCena } from './scene3d.js';
import { PARTS, PRINT, HARDWARE } from './data.js';
mountShell();

const D = await fetch('/dados/projeto.json').then(r => r.json());
const M = D.cad.medidas, MAS = D.cad.massas, DEG = Math.PI / 180;

/* ---------- 3D ---------- */
let cena = null;
function info(key) {
  const p = key && PARTS[key];
  if (!p) { $('#cinfo').hidden = true; $$('#tree label').forEach(l => l.classList.remove('sel')); return; }
  $('#cinfo').hidden = false; $('#cinfo-g').textContent = p.group; $('#cinfo-n').textContent = p.name; $('#cinfo-s').textContent = p.spec;
  const stl = { roda: 'roda', braco: 'braco', suporte_sensores: 'suporte_sensores', base: 'base', bandeja: 'bandeja', almofadas: 'batente_tpu' }[key];
  $('#cinfo-l').innerHTML = (stl ? `<a href="/cad/stl/${stl}.stl" download>STL de impressão ↓</a>` : '') + `<a href="simulacao.html#parte=${key}">ver na simulação →</a>`;
  $$('#tree label').forEach(l => l.classList.toggle('sel', l.dataset.k === key));
}
try {
  cena = criarCena($('#cadview'), { medidas: M, onSelect: info });
  cena.carregadas.then(() => { $('#cad-loading').style.display = 'none'; }).catch(() => { $('#cad-loading').textContent = 'não foi possível carregar as peças'; });
} catch (e) {
  console.error(e);
  $('#cad-loading').textContent = 'Não foi possível iniciar o WebGL neste navegador. As tabelas abaixo continuam valendo.';
}
$('#cinfo-x').addEventListener('click', () => cena && cena.select(null));
$$('[data-cam]').forEach(b => b.addEventListener('click', () => cena && cena.flyTo(...cena.CAMS[b.dataset.cam])));

let theta = 0, phi = 0, anim = false, spin = false, tA = 0;
const setTheta = v => { theta = v; $('#c-theta').value = v; $('#co-theta').textContent = fmt(v, 1) + '°'; };
setTheta(0);
$('#c-theta').addEventListener('input', e => { anim = false; $('#c-anim').setAttribute('aria-pressed', 'false'); setTheta(+e.target.value); });
$('#c-anim').addEventListener('click', e => { anim = !anim; e.currentTarget.setAttribute('aria-pressed', String(anim)); tA = 0; });
$('#c-spin').addEventListener('click', e => { spin = !spin; e.currentTarget.setAttribute('aria-pressed', String(spin)); });
$('#c-exp').addEventListener('input', e => { $('#co-exp').textContent = nf(+e.target.value * 100, 0) + ' %'; cena && cena.setExplode(+e.target.value); });
$('#co-exp').textContent = '0 %';
$('#c-cut').addEventListener('change', e => cena && cena.setCut(e.target.checked));
$('#c-lbl').addEventListener('change', e => cena && cena.setLabels(e.target.checked));

// lista de peças por grupo
const GRUPOS = ['Pêndulo', 'Base', 'Eletrônica', 'Potência'];
const COR = { roda: '#EE8A1E', parafusos_m8: '#AEB4BA', flange: '#C9CED3', braco: '#3D78B5', motor: '#B9BEC4', rolamentos: '#C9CED3', suporte_sensores: '#D9B11E', sensores: '#55595E', mpu6050: '#2F5FD0', barra: '#C9CED3', base: '#66717D', almofadas: '#141414', protecao: '#CFE8F2', bandeja: '#2E4A4A', blackpill: '#1B1D22', ibt2: '#A61F27', barramento: '#1C2430', protoboard: '#ECEBE6', fonte: '#C2C8D0' };
$('#tree').innerHTML = GRUPOS.map(g => `<div class="grp">${g}</div>` + Object.entries(PARTS).filter(([, p]) => p.group === g).map(([k, p]) =>
  `<label data-k="${k}"><input type="checkbox" checked data-k="${k}"><i style="background:${COR[k] || '#999'}"></i><span>${p.name}</span><small>${p.qty}</small></label>`).join('')).join('');
$$('#tree input').forEach(c => c.addEventListener('change', e => cena && cena.setVisible(e.target.dataset.k, e.target.checked)));
$$('#tree label').forEach(l => l.addEventListener('click', e => { if (e.target.tagName !== 'INPUT') { e.preventDefault(); cena && cena.focusPart(l.dataset.k); } }));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (anim) { tA += dt; setTheta(Math.round(25 * Math.sin(tA * 1.6) * 2) / 2); }
  if (spin) phi += dt * 2 * Math.PI * 0.8;
  if (cena) { cena.setPose(theta * DEG, phi); cena.render(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
onThemeChange(() => { cena && cena.theme(); desenharPilha(); });

/* ---------- pilha do pivô ---------- */
function desenharPilha() {
  const y0 = M.y_mancal_tras - 3, y1 = y0 + M.barra_comp;
  const itens = [
    ['suporte de trás', M.y_mancal_tras, M.y_mancal_tras + M.mancal_esp, 'fixo', 36],
    ['colar', -M.tubo_comp - M.colar_esp, -M.tubo_comp, 'fixo', 20],
    ['rolamento', -M.tubo_comp, -M.tubo_comp + M.rol_esp, 'gira', 26],
    ['tubo do braço', -M.tubo_comp + M.rol_esp, -M.rol_esp, 'gira', 30],
    ['rolamento', -M.rol_esp, 0, 'gira', 26],
    ['colar', 0, M.colar_esp, 'fixo', 20],
    ['suporte da frente', M.y_mancal_frente, M.y_mancal_frente + M.mancal_esp, 'fixo', 36],
  ];
  const W = 760, H = 210, X = y => 50 + (y - (y0 - 4)) / (y1 - y0 + 8) * (W - 100), cy = 100;
  let h = `<text x="${X(y0)}" y="24" font-size="11" fill="var(--muted)" font-family="var(--f-mono)">trás (bandeja)</text><text x="${X(y1)}" y="24" font-size="11" fill="var(--muted)" font-family="var(--f-mono)" text-anchor="end">frente (roda)</text>`;
  h += `<rect x="${X(y0)}" y="${cy - 4}" width="${X(y1) - X(y0)}" height="8" rx="2" fill="var(--muted)" opacity=".55"/>`;
  itens.forEach(([n, a, b, tipo, hh], i) => {
    const gira = tipo === 'gira';
    h += `<rect x="${X(a)}" y="${cy - hh}" width="${Math.max(2, X(b) - X(a))}" height="${2 * hh}" rx="3" fill="${gira ? 'color-mix(in srgb,var(--accent) 30%,var(--surface))' : 'var(--sunken)'}" stroke="${gira ? 'var(--accent)' : 'var(--line)'}" stroke-width="1.3"/>`;
    const ty = i % 2 ? cy + hh + 18 : cy - hh - 8;
    h += `<text x="${(X(a) + X(b)) / 2}" y="${ty}" font-size="11" text-anchor="middle" fill="var(--ink)" font-family="var(--f-body)">${n}</text>`;
    h += `<text x="${(X(a) + X(b)) / 2}" y="${ty + (i % 2 ? 13 : -13)}" font-size="9.5" text-anchor="middle" fill="var(--muted)" font-family="var(--f-mono)">${nf(b - a, 0)} mm</text>`;
  });
  h += `<line x1="${X(y0)}" y1="${H - 12}" x2="${X(y1)}" y2="${H - 12}" stroke="var(--muted)" stroke-width="1"/><text x="${(X(y0) + X(y1)) / 2}" y="${H - 16}" font-size="10.5" text-anchor="middle" fill="var(--muted)" font-family="var(--f-mono)">barra de 8 mm · ${nf(M.barra_comp, 0)} mm, 3 mm para fora de cada suporte</text>`;
  $('#stack').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pilha do pivô">${h}</svg>`;
}
desenharPilha();

/* ---------- impressão ---------- */
let total = 0, petg = 0;
$('#pcards').innerHTML = PRINT.map(p => {
  const m = MAS[p.k] || {};
  total += (m.massa_g || 0) * p.q; if (p.m === 'PETG') petg += (m.massa_g || 0) * p.q;
  return `<article class="pcard"><img src="/cad/vistas/${p.k}.png" alt="${p.n}, como sai da impressora" loading="lazy">
    <header><h4>${p.n}</h4><span class="q">${p.q} × ${p.m}</span></header><p>${p.uso}</p>
    <div class="kv"><div><span>massa prevista</span><b>${nf(m.massa_g || 0, 0)} g</b></div><div><span>dimensões</span><b>${(m.dimensoes_mm || []).map(v => nf(v, 0)).join(' × ')} mm</b></div></div>
    <p class="mono" style="font-size:.76rem">${p.imp}</p>
    <footer><a class="dl" href="/cad/stl/${p.k}.stl" download>STL ↓</a></footer></article>`;
}).join('');
$('#dlstats').innerHTML = `<div><b>${PRINT.reduce((s, p) => s + p.q, 0)}</b><span>peças impressas</span></div><div><b>${nf(petg, 0)} g</b><span>de PETG</span></div><div><b>${nf(D.roda.massa * 1000, 0)} g</b><span>roda completa, com os M8</span></div><div><b>${nf(D.pendulo.massa_total * 1000, 0)} g</b><span>pêndulo completo</span></div>`;

/* ---------- fixadores ---------- */
$('#tbl-hw tbody').innerHTML = HARDWARE.map(([a, q, o, t]) => `<tr><td><b>${a}</b></td><td class="num mono">${q}</td><td class="muted">${o}</td><td class="mono">${t}</td></tr>`).join('');
