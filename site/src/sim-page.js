// Página da simulação: bancada virtual (planta + sensores + firmware) a 1 kHz, cena 3D com o CAD do
// repositório, comandos iguais aos da serial do firmware, gráficos, máquina de estados e robustez.
import { mountShell, $, $$, fmt, css } from './shell.js';
import { Bancada, ensaio, ESTADOS, FALHAS, LEIS, DEG, RPM } from './sim-core.js';
import { PARTS, LED, FALHAS_TXT } from './data.js';
import { loadSheet, statusOf } from './sheet.js';
import { criarCena } from './scene3d.js';
import { Strip } from './strip.js';
mountShell();

const D = await fetch('/dados/projeto.json').then(r => r.json());
let SHEET = null;
loadSheet().then(s => { SHEET = s; });

/* ================= terminal ================= */
const term = $('#term');
function tprint(msg, cls) {
  const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = msg;
  term.appendChild(d); while (term.childNodes.length > 160) term.removeChild(term.firstChild);
  term.scrollTop = term.scrollHeight;
}

/* ================= bancada ================= */
const B = new Bancada(D);
let timeScale = 1, auto = null, lastSeq = 0;
const NOME_LEI = { lqr: 'LQR', lqi: 'LQI', pid: 'PID' };
const f3 = v => fmt(v, Math.abs(v) < 0.01 ? 5 : Math.abs(v) < 1 ? 4 : Math.abs(v) < 100 ? 3 : 1);

function boasVindas() {
  tprint('# pendulo com roda de reacao - Black Pill STM32F411 - laco de 1 kHz', 't');
  tprint(`# lei do equilibrio: ${NOME_LEI[B.fw.g.lei]}  |  digite ? para os comandos`, 't');
}
function ajuda() {
  ['# comandos:', '#  a            armar (igual ao botao KEY)', '#  s            parar', '#  m <pct>      ensaio em malha aberta, -45 a 45 %',
    '#  lei lqr|lqi|pid   lei do equilibrio (fora de EQUILIBRA)', '#  cfg  diag  ?'].forEach(l => tprint(l, 't'));
}
function cfg() {
  const g = B.fw.g;
  tprint(`# K1=${f3(g.k1)} K2=${f3(g.k2)} K3=${f3(g.k3)} imax=${fmt(g.i_max, 1)} A`, 't');
  tprint(`# trim=${fmt(B.fw.trim / DEG, 3)} graus  corte=${fmt(D.firmware.theta_corte, 0)} graus  wmax=${fmt(g.w_max, 1)} rad/s`, 't');
  tprint(`# lei do equilibrio: ${NOME_LEI[g.lei]}`, 't');
}
function diag() {
  const enc = Math.floor(B.phi * B.K.cpr / (2 * Math.PI));
  tprint(`# relogio: cristal 25 MHz  MPU6050 WHO_AM_I=0x68 erros_i2c=${B.imuFalha ? '>0' : 0}`, 't');
  tprint(`# encoder=${enc}  vbus=${fmt(B.vbus(), 3)} V  estado=${B.fw.state} falha=${FALHAS[B.fw.fault]}`, 't');
}
function setLei(l) {
  if (!B.fw.setLaw(l)) { tprint('# a lei so muda fora de EQUILIBRA (mande s antes)', 'bang'); return false; }
  tprint(`# lei do equilibrio: ${NOME_LEI[l]}`, 'ok'); syncLei(); return true;
}
function command(raw) {
  const c = raw.trim().toLowerCase(); if (!c) return;
  tprint('> ' + raw.trim());
  const [cmd, arg] = c.split(/\s+/);
  if (cmd === 'a' || cmd === 'arm') B.ev.button = true;
  else if (cmd === 's' || cmd === 'stop') { B.ev.stop = true; auto = null; }
  else if (cmd === 'm' && arg !== undefined) { const v = parseFloat(arg.replace(',', '.')); if (isFinite(v)) { B.ev.manual_req = true; B.ev.manual_duty = v / 100; } }
  else if (cmd === 'lei' && arg) { if (LEIS[arg]) setLei(arg); else tprint('# use: lei lqr|lqi|pid', 'bang'); }
  else if (cmd === 'cfg') cfg();
  else if (cmd === 'diag') diag();
  else ajuda();
}

/* ================= gráficos ================= */
const um = D.pendulo.u_max, im = D.pendulo.i_max, wm = D.pendulo.w_max * RPM, cut = D.firmware.theta_corte;
const charts = [
  new Strip($('#cv-th'), { min: -27, max: 27, ticks: [-25, -10, 0, 10, 25], lines: [{ v: cut, c: 'crit' }, { v: -cut, c: 'crit' }], series: [{ c: 'trace' }, { c: 'trace2', dash: [3, 2], w: 1.2 }] }),
  new Strip($('#cv-rpm'), { min: -2400, max: 2400, ticks: [-2000, -1000, 0, 1000, 2000], lines: [{ v: wm, c: 'crit' }, { v: -wm, c: 'crit' }], series: [{ c: 'accent' }] }),
  new Strip($('#cv-u'), { min: -13, max: 13, ticks: [-12, -6, 0, 6, 12], lines: [{ v: um, c: 'warn' }, { v: -um, c: 'warn' }], series: [{ c: 'trace' }] }),
  new Strip($('#cv-i'), { min: -12, max: 12, ticks: [-10, -5, 0, 5, 10], lines: [{ v: im, c: 'warn' }, { v: -im, c: 'warn' }], series: [{ c: 'trace' }] }),
];
let COL = {};
const readColors = () => { COL = { line: css('--line'), muted: css('--muted'), trace: css('--trace'), trace2: css('--trace2'), accent: css('--accent'), warn: css('--warn'), crit: css('--crit'), ok: css('--ok') }; };
readColors();
function pushCharts() {
  charts[0].push([B.x[0] / DEG, B.fw.theta / DEG]); charts[1].push([B.x[2] * RPM]); charts[2].push([B.out.enable && !B.out.brake ? B.out.duty * B.vbus() : 0]); charts[3].push([B.i]);
}

/* ================= cena 3D ================= */
let three = null;
try {
  three = criarCena($('#viewport'), { medidas: D.cad.medidas, onSelect: showInfo });
} catch (e) {
  console.error(e);
  const d = document.createElement('div'); d.className = 'err3d';
  d.textContent = 'Não foi possível iniciar o WebGL neste navegador. A simulação, os gráficos e as tabelas continuam funcionando.';
  $('#viewport').appendChild(d);
}
function showInfo(key) {
  const p = key && PARTS[key];
  if (!p) { $('#info').hidden = true; return; }
  $('#info').hidden = false;
  $('#info-group').textContent = p.group; $('#info-name').textContent = p.name; $('#info-spec').textContent = p.spec;
  const row = SHEET && statusOf(SHEET.rows, p.match);
  const [cls, label] = !row ? ['mute', 'Pendente'] : row.state === 'ok' ? ['ok', 'Comprado'] : row.state === 'warn' ? ['warn', 'Registrado'] : ['mute', 'Pendente'];
  $('#info-meta').innerHTML = `<span class="chip ${cls}">${label}</span><span class="mono muted" style="font-size:.78rem">qtd. ${p.qty}</span>` + (row && row.price ? `<span class="mono" style="font-size:.78rem">${row.price}${row.buyer ? ' · ' + row.buyer : ''}</span>` : '');
  $('#info-links').innerHTML = row && row.link ? `<a href="${row.link}" target="_blank" rel="noopener">anúncio comprado ↗</a>` : '';
}
$('#info-x').addEventListener('click', () => three && three.select(null));

/* ================= HUD ================= */
const POR_QUE = { PARADO: 'motor desligado · aperte KEY', CALIBRA: 'medindo o viés do giroscópio · braço parado', ARMADO: 'leve o braço até a vertical', MANUAL: 'ensaio em malha aberta' };
let lastState = '';
function updateHud() {
  const fw = B.fw, st = fw.state;
  if (st !== lastState) { $('#statePill').className = 'hud-card state-pill st-' + st; $('#stateName').textContent = st; lastState = st; drawFsm(); }
  $('#stateWhy').textContent = st === 'EQUILIBRA' ? 'equilibrando · ' + LEIS[fw.g.lei] : st === 'FALHA' ? `falha ${fw.fault}: ${FALHAS[fw.fault]} · roda freada` : POR_QUE[st];
  const rpm = B.x[2] * RPM, u = B.out.enable && !B.out.brake ? B.out.duty * B.vbus() : 0;
  $('#r-th').textContent = fmt(B.x[0] / DEG, 2) + '°';
  $('#r-the').textContent = fmt(fw.theta / DEG, 2) + '°';
  $('#r-thd').textContent = fmt(B.x[1], 2) + ' rad/s';
  const rr = $('#r-rpm'); rr.textContent = fmt(rpm, 0) + ' rpm'; rr.className = Math.abs(rpm) > wm ? 'crit' : Math.abs(rpm) > 0.7 * wm ? 'warn' : '';
  $('#r-u').textContent = fmt(u, 2) + ' V';
  const ri = $('#r-i'); ri.textContent = fmt(B.i, 2) + ' A'; ri.className = Math.abs(B.i) > 0.95 * im ? 'warn' : '';
  $('#r-ref').textContent = fmt(B.out.ref / DEG, 2) + '°';
  $('#r-lei').textContent = NOME_LEI[fw.g.lei];
  $('#c-th').textContent = fmt(B.x[0] / DEG, 1) + '°';
  $('#c-rpm').textContent = 'máx ' + fmt(B.max.rpm, 0);
  $('#c-u').textContent = fmt(u, 1) + ' V';
  $('#c-i').textContent = 'máx ' + fmt(B.max.i, 1) + ' A';
  const al = [];
  if (st === 'FALHA') al.push(`FALHA ${fw.fault}: ${FALHAS[fw.fault]}`);
  if (B.imuFalha) al.push('MPU6050 sem resposta');
  if (B.fonteFora) al.push('Fonte desligada');
  const html = al.map(a => `<div class="alert">${a}</div>`).join('');
  if ($('#alerts').innerHTML !== html) $('#alerts').innerHTML = html;
  $('#b-hand').disabled = !!B.mao;
}
function flushEvents() {
  for (const e of B.log) if (e.n > lastSeq) { lastSeq = e.n; tprint(`[${e.t.toFixed(2).padStart(6)} s] ${e.msg}`, e.tipo); }
}

/* ================= máquina de estados e arquitetura (SVG) ================= */
const NOS = { PARADO: [80, 60], CALIBRA: [270, 60], ARMADO: [470, 60], EQUILIBRA: [470, 200], MANUAL: [100, 200], FALHA: [290, 250] };
function drawFsm() {
  const svg = $('#fsm'); if (!svg) return;
  const cur = B.fw.state;
  const edge = (a, b, label, bend = 0, lx = 0, ly = 0) => {
    const [x1, y1] = NOS[a], [x2, y2] = NOS[b];
    const mx = (x1 + x2) / 2 + bend * (y2 - y1) / 100, my = (y1 + y2) / 2 - bend * (x2 - x1) / 100;
    return `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="var(--muted)" stroke-width="1.3" marker-end="url(#arr)"/>` +
      (label ? `<text x="${mx + lx}" y="${my + ly}" font-size="10.5" fill="var(--muted)" text-anchor="middle" font-family="var(--f-mono)">${label}</text>` : '');
  };
  let h = `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--muted)"/></marker></defs>`;
  h += edge('PARADO', 'CALIBRA', 'KEY / a', 0, 0, -8);
  h += edge('CALIBRA', 'ARMADO', '1 s parado', 0, 0, -8);
  h += edge('ARMADO', 'EQUILIBRA', '|θ| < 3° por 0,1 s', 0, 70, 0);
  h += edge('EQUILIBRA', 'PARADO', 'KEY / s', -14, -10, -6);
  h += edge('PARADO', 'MANUAL', 'm <pct>', 14, -30, 0);
  h += edge('MANUAL', 'PARADO', '15 s / s', 14, 34, 0);
  h += edge('EQUILIBRA', 'FALHA', 'proteções', 10, 26, 14);
  h += edge('FALHA', 'PARADO', 'KEY / s', 22, -40, 10);
  for (const [k, [x, y]] of Object.entries(NOS)) {
    const on = k === cur, w = k.length * 8.6 + 28;
    const fill = on ? (k === 'FALHA' ? 'var(--crit)' : k === 'EQUILIBRA' ? 'var(--ok)' : k === 'MANUAL' ? 'var(--warn)' : 'var(--accent)') : 'var(--surface)';
    h += `<rect x="${x - w / 2}" y="${y - 16}" width="${w}" height="32" rx="7" fill="${fill}" stroke="${on ? fill : 'var(--line)'}" stroke-width="1.5"/>`;
    h += `<text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="13" font-weight="700" letter-spacing=".04em" font-family="var(--f-display)" fill="${on ? 'var(--surface)' : 'var(--ink)'}">${k}</text>`;
  }
  h += `<text x="560" y="262" text-anchor="middle" font-size="10.5" fill="var(--crit)" font-family="var(--f-mono)">inclinação · rotação · MPU6050</text><text x="560" y="276" text-anchor="middle" font-size="10.5" fill="var(--crit)" font-family="var(--f-mono)">tensão · motor travado</text>`;
  svg.innerHTML = h;
}
function drawArch() {
  const svg = $('#arch');
  const Bx = (x, y, w, h, t, sub, accent) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="var(--surface)" stroke="${accent ? 'var(--accent)' : 'var(--line)'}" stroke-width="${accent ? 1.6 : 1.2}"/><text x="${x + 10}" y="${y + 19}" font-size="12.5" font-weight="600" fill="var(--ink)" font-family="var(--f-body)">${t}</text><text x="${x + 10}" y="${y + 35}" font-size="10.5" fill="var(--muted)" font-family="var(--f-mono)">${sub}</text>`;
  const A = (d, c = 'var(--muted)') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="1.4" marker-end="url(#arr2)"/>`;
  let h = `<defs><marker id="arr2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--muted)"/></marker></defs>`;
  h += `<rect x="6" y="8" width="196" height="210" rx="10" fill="none" stroke="var(--accent)" stroke-dasharray="5 4"/><text x="16" y="28" font-size="10" letter-spacing=".12em" fill="var(--accent)" font-family="var(--f-mono)">BRAÇO (GIRA)</text>`;
  h += `<rect x="290" y="8" width="384" height="284" rx="10" fill="none" stroke="var(--line)" stroke-dasharray="5 4"/><text x="300" y="28" font-size="10" letter-spacing=".12em" fill="var(--muted)" font-family="var(--f-mono)">BANDEJA E PROTOBOARD</text>`;
  h += Bx(18, 40, 172, 44, 'MPU6050', 'I2C1 · PB6/PB7');
  h += Bx(18, 98, 172, 44, 'Encoder (2 × LM393)', 'TIM2 · PA15/PB3 · 160/volta');
  h += Bx(18, 156, 172, 44, 'Motor 775 + roda', '12 × M8 · Ø 116 mm', true);
  h += `<text x="246" y="112" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="var(--f-mono)">laço</text><text x="246" y="125" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="var(--f-mono)">no pivô</text>`;
  h += Bx(310, 40, 200, 88, 'Black Pill STM32F411', 'laço de 1 kHz', true);
  h += `<text x="320" y="92" font-size="10.5" fill="var(--muted)" font-family="var(--f-mono)">LQR · LQI · PID</text><text x="320" y="106" font-size="10.5" fill="var(--muted)" font-family="var(--f-mono)">IWDG 100 ms · freio na falha</text>`;
  h += Bx(540, 40, 120, 44, 'Notebook', 'USB-C · 200 Hz');
  h += Bx(310, 156, 200, 44, 'IBT-2 (BTS7960)', 'PB0/PB1 PWM 20 kHz · EN PB10');
  h += Bx(310, 232, 350, 48, 'Fonte 12 V → B+ do IBT-2 (direto)', '2 × 4700 µF nos fios · R1 10k + R2 2,2k → PA4');
  h += A('M190 62 C 250 62, 250 70, 308 70') + A('M190 120 C 250 120, 250 96, 308 96');
  h += A('M410 128 L410 154') + A('M310 178 C 250 178, 250 178, 192 178', 'var(--accent)') + A('M510 62 L538 62');
  h += A('M420 232 L420 202', 'var(--crit)');
  svg.innerHTML = h;
}

/* ================= tabelas ================= */
$('#tbl-led tbody').innerHTML = LED.map(([a, b]) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`).join('');
$('#tbl-falhas tbody').innerHTML = FALHAS_TXT.map(([n, a, b]) => `<tr><td class="num mono">${n}</td><td><b>${a}</b></td><td class="muted">${b}</td></tr>`).join('');
const VAR = Object.entries(D.variacoes);
function tabelaCasos(nav) {
  $('#tbl-cases tbody').innerHTML = VAR.map(([nome], i) => `<tr><td>${nome}</td>` + ['lqr', 'lqi', 'pid'].map(l => {
    const py = D.leis[l].robustez[i], n = nav && nav[l] && nav[l][i];
    const c = r => `<span class="${r.ok ? 'ok' : 'crit'}">${r.ok ? '✓' : '✗'}</span> ${fmt(r.pico, 0)}`;
    return `<td class="num mono">${c({ ok: py.ok, pico: py.pico_rpm })} · ${n ? c(n) : '<span class="muted">—</span>'}</td>`;
  }).join('') + '</tr>').join('');
}
tabelaCasos(null);
$('#b-runall').addEventListener('click', async () => {
  const nav = { lqr: [], lqi: [], pid: [] }, t0 = performance.now();
  $('#b-runall').disabled = true;
  for (const l of ['lqr', 'lqi', 'pid']) for (const [nome, f] of VAR) {
    $('#runinfo').textContent = `rodando ${NOME_LEI[l]} · ${nome}…`;
    await new Promise(r => setTimeout(r, 0));
    const r = ensaio(D, { lei: l, theta0: 5 * DEG, T: 6, variacao: f, passo: 50 });
    const n = r.th.length, fim = r.th.slice(Math.floor(n * 2 / 3));
    nav[l].push({ ok: !r.caiu && r.estado === 'EQUILIBRA' && fim.every(v => Math.abs(v) < 1.5), pico: r.maxRpm });
    tabelaCasos(nav);
  }
  $('#runinfo').textContent = `30 ensaios em ${fmt((performance.now() - t0) / 1000, 1)} s no navegador`;
  $('#b-runall').disabled = false;
});

/* ================= controles ================= */
function syncLei() {
  const l = B.fw.g.lei, g = B.fw.g;
  $$('#seg-lei button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === l)));
  $('#kline').textContent = l === 'lqi' ? `u = −K·[θ, θ̇, ω, φ]  K = [${[g.q1, g.q2, g.q3, g.q4].map(f3).join('  ')}]`
    : l === 'pid' ? `kp ${f3(g.kp)} · ki ${f3(g.ki)} · kd ${f3(g.kd)} · θref = −(${f3(g.kw)}·ω + ${f3(g.kwi)}·φ)`
    : `u = −K·[θ − trim, θ̇, ω]  K = [${[g.k1, g.k2, g.k3].map(f3).join('  ')}]`;
}
$$('#seg-lei button').forEach(b => b.addEventListener('click', () => command('lei ' + b.dataset.v)));
$('#b-key').addEventListener('click', () => command('a'));
$('#b-stop').addEventListener('click', () => command('s'));
$('#b-hand').addEventListener('click', () => { B.levarVertical(); tprint('# mão levando o braço até a vertical', 't'); });
$('#b-kl').addEventListener('click', () => { B.x[1] += 1.5; });
$('#b-kr').addEventListener('click', () => { B.x[1] -= 1.5; });
$('#b-reset').addEventListener('click', () => { auto = null; B.reiniciar(B.batente * 0.92 * (B.x[0] < 0 ? -1 : 1)); charts.forEach(c => c.clear()); term.innerHTML = ''; lastSeq = 0; boasVindas(); });
$('#b-auto').addEventListener('click', () => {
  if (B.fw.state === 'EQUILIBRA') return;
  if (B.fw.state !== 'PARADO') command('s');
  auto = { fase: 'ligar', t: B.t };
});
$$('#scn button').forEach(b => b.addEventListener('click', () => {
  auto = null;
  const id = b.dataset.scn;
  if (id === 'vies') { B.vies = 2 * DEG; syncSens(); }
  else if (B.vies === 2 * DEG) { B.vies = 0; syncSens(); }
  const th = { s5: 5, s15: 15, s21: 21, vies: 0 }[id] * DEG;
  charts.forEach(c => c.clear()); B.soltar(th);
  $$('#scn button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
}));
function syncSens() {
  $('#rng-bias').value = B.vies / DEG; $('#o-bias').textContent = (B.vies < 0 ? '−' : '') + fmt(Math.abs(B.vies / DEG), 2) + '°';
}
$('#chk-real').addEventListener('change', e => { B.realista = e.target.checked; });
$('#rng-bias').addEventListener('input', e => { B.vies = +e.target.value * DEG; syncSens(); });
$('#sel-var').innerHTML = VAR.map(([n], i) => `<option value="${i}">${n}</option>`).join('');
$('#sel-var').addEventListener('change', e => { const [nome, f] = VAR[+e.target.value]; B.configurar(f); tprint(`# planta real: ${nome}`, 't'); });
$('#rng-vs').addEventListener('input', e => { B.vbusSet = +e.target.value; $('#o-vs').textContent = fmt(B.vbusSet, 1) + ' V'; });
$('#chk-imu').addEventListener('change', e => { B.imuFalha = e.target.checked; });
$('#chk-fonte').addEventListener('change', e => { B.fonteFora = e.target.checked; });
$$('#seg-speed button').forEach(b => b.addEventListener('click', () => { timeScale = +b.dataset.v; $$('#seg-speed button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
$('#cmdform').addEventListener('submit', e => { e.preventDefault(); command($('#cmd').value); $('#cmd').value = ''; });
$$('[data-cam]').forEach(b => b.addEventListener('click', () => three && three.flyTo(...three.CAMS[b.dataset.cam])));
$('#tgl-prot').addEventListener('click', e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(v)); three && three.setVisible('protecao', v); });
$('#tgl-fios')?.addEventListener('click', e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(v)); three && three.setWires(v); });
$('#tgl-labels').addEventListener('click', e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(v)); three && three.setLabels(v); });
$('#rng-explode').addEventListener('input', e => three && three.setExplode(+e.target.value));
const onTheme = () => { readColors(); three && three.theme(); drawFsm(); drawArch(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onTheme);
new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

// sequência "ligar, calibrar e levar à vertical"
function passoAuto() {
  if (!auto) return;
  const st = B.fw.state;
  if (auto.fase === 'ligar' && st === 'PARADO' && B.t - auto.t > 0.05) { B.ev.button = true; auto.fase = 'calibra'; }
  else if (auto.fase === 'calibra' && st === 'ARMADO') { B.levarVertical(); auto.fase = 'mao'; }
  else if (auto.fase === 'mao' && (st === 'EQUILIBRA' || st === 'FALHA' || st === 'PARADO')) auto = null;
}

/* ================= laço ================= */
boasVindas(); syncLei(); syncSens(); drawFsm(); drawArch();
const hash = new URLSearchParams(location.hash.slice(1)), hp = hash.get('parte');
// simulacao.html#ensaio=vies&lei=lqi → já começa num ensaio (links da página de modelagem)
if (hash.get('lei') && LEIS[hash.get('lei')]) { B.fw.setLaw(hash.get('lei')); syncLei(); }
if (hash.get('ensaio')) { const b = document.querySelector(`#scn button[data-scn="${hash.get('ensaio')}"]`); if (b) b.click(); }
if (three) three.carregadas.then(() => { if (hp && PARTS[hp]) setTimeout(() => three.focusPart(hp), 300); });
let acc = 0, last = performance.now(), tick = 0, frameN = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (timeScale > 0) {
    acc += dt * timeScale; let n = 0;
    while (acc >= 0.001 && n < 120) { passoAuto(); B.passo(); acc -= 0.001; n++; if (++tick % 10 === 0) pushCharts(); }
    if (n >= 120) acc = 0;
  }
  if (three) {
    three.setPose(B.x[0], B.phi);
    three.setTelemetry({
      state: B.fw.state,
      fault: B.fw.fault,
      t: now / 1000,
      phi: B.phi,
      imuFalha: B.imuFalha,
      fonteFora: B.fonteFora,
      duty: B.out.duty,
      enable: B.out.enable && !B.out.brake,
    });
    three.render();
  }
  if (++frameN % 2 === 0) { updateHud(); flushEvents(); charts.forEach(c => c.draw(COL)); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
