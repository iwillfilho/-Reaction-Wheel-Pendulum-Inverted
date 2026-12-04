// Ensaios da bancada: roteiros que mandam os comandos da serial na ordem certa, param o motor no fim,
// gravam a telemetria e deixam um resumo com o CSV. Mesma conexão da bancada (Web Serial ou simulador).
import { mountShell, $, $$, fmt, css } from './shell.js';
import { FALHAS } from './sim-core.js';
import { Strip } from './strip.js';
import { SerialLink, SimLink, parseLinha, lerInfo } from './bancada-link.js';
mountShell();

const D = await fetch('/dados/projeto.json').then(r => r.json());
const CPR = D.roda && D.roda.n_ranhuras ? 4 * D.roda.n_ranhuras : 160;
const NOME_LEI = { lqr: 'LQR', lqi: 'LQI', pid: 'PID' };
const esperar = ms => new Promise(r => setTimeout(r, ms));

/* ================= estado ================= */
let modo = location.hash === '#sim' || !SerialLink.suportado ? 'sim' : 'placa';
let link = null, info = {}, ult = null, nD = 0, taxa = 0, vbHist = [];
let ensaio = null;            // { nome, linhas: [[t, texto]], abortado, motivo }
let tentativa = null;         // equilíbrio em andamento (registrado sozinho)
let marca = '';               // ponto mexido no monitor da fonte
const resultados = [];

/* ================= terminal ================= */
const term = $('#term');
function tprint(msg, cls) {
  const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = msg;
  term.appendChild(d); while (term.childNodes.length > 300) term.removeChild(term.firstChild);
  term.scrollTop = term.scrollHeight;
}
function enviar(cmd, eco = true) {
  if (!link || !link.conectado) { tprint('» sem conexão', 'bang'); return false; }
  if (eco && cmd) tprint('> ' + cmd);
  if (ensaio) ensaio.linhas.push([performance.now(), '> ' + cmd]);
  return link.enviar(cmd);
}

/* ================= gráficos ================= */
const N = 2000;
const charts = {
  vb: new Strip($('#cv-vb'), { n: N, min: 0, max: 19, ticks: [0, 6, 12, 18], lines: [{ v: 9, c: 'crit' }, { v: 16.5, c: 'crit' }], series: [{ c: 'ok' }] }),
  u: new Strip($('#cv-u'), { n: N, min: -13, max: 13, ticks: [-12, -6, 0, 6, 12], lines: [{ v: 11.4, c: 'warn' }, { v: -11.4, c: 'warn' }], series: [{ c: 'trace' }] }),
  rpm: new Strip($('#cv-rpm'), { n: N, min: -2400, max: 2400, ticks: [-2000, -1000, 0, 1000, 2000], lines: [{ v: 2000, c: 'crit' }, { v: -2000, c: 'crit' }], series: [{ c: 'accent' }] }),
  th: new Strip($('#cv-th'), { n: N, min: -27, max: 27, ticks: [-25, -10, 0, 10, 25], lines: [{ v: 20, c: 'crit' }, { v: -20, c: 'crit' }], series: [{ c: 'trace' }] }),
};
let COL = {};
const readColors = () => { COL = { line: css('--line'), muted: css('--muted'), trace: css('--trace'), trace2: css('--trace2'), accent: css('--accent'), warn: css('--warn'), crit: css('--crit'), ok: css('--ok') }; };
readColors();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readColors);
new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

/* ================= dados que chegam ================= */
const ouvintes = new Set();   // roteiros que querem cada amostra
const handlers = {
  linha(l) {
    const r = parseLinha(l);
    if (!r) return;
    if (ensaio) ensaio.linhas.push([performance.now(), l]);
    if (r.tipo === 'D') amostra(r); else mensagem(r.texto);
  },
  status: conexao,
};
function amostra(s) {
  ult = s; nD++;
  charts.vb.push([s.vbus]); charts.u.push([s.u]); charts.rpm.push([s.rpm]); charts.th.push([s.theta]);
  vbHist.push(s.vbus); if (vbHist.length > 40) vbHist.shift();
  for (const f of ouvintes) f(s);
  acompanharEquilibrio(s);
}
function mensagem(t) {
  const leiAntes = info.lei;
  lerInfo(t, info);
  let m;
  if ((m = t.match(/SCL\(B6\)=(\d) SDA\(B7\)=(\d)/))) info.i2c = { scl: +m[1], sda: +m[2], normal: null, trocada: null };
  if (info.i2c && (m = t.match(/varredura (normal|trocada).*?: (.+)$/))) info.i2c[m[1]] = m[2].trim();
  const ruim = /ERRO|FALHA|falha|so muda|so com|INVERTIDO|insuficiente|use:|ninguem|presa|sem resposta/.test(t) && !/falha=nenhuma/.test(t);
  tprint(t, ruim ? 'bang' : /lei do equilibrio|OK|respondeu/.test(t) ? 'ok' : 't');
  if (info.lei !== leiAntes) syncLei();
}

/* ================= conexão ================= */
const TXT = {
  placa: {
    conectando: ['Conectando…', 'abrindo a porta serial'],
    conectado: ['Black Pill conectada', 'USB-C · porta serial virtual'],
    desconectado: ['Desconectada', 'conecte a Black Pill pelo USB-C e clique em Conectar'],
    perdida: ['Conexão perdida', 'o cabo saiu ou a placa reiniciou; ao voltar, ela reconecta sozinha'],
    erro: ['A porta não abriu', 'feche outros programas que usam a porta (monitor serial, página da bancada) e tente de novo'],
  },
  sim: { conectado: ['Simulação ativa', 'planta, sensores e firmware a 1 kHz no navegador'], desconectado: ['Simulação parada', ''] },
};
const CLS = { conectando: 'busy', conectado: 'on', desconectado: 'off', perdida: 'lost', erro: 'lost' };
function conexao(est, det) {
  const [nome, sub] = (TXT[modo][est] || [est, '']);
  $('#conn-status').className = 'conn-status ' + (CLS[est] || 'off');
  $('#conn-nome').textContent = nome;
  $('#conn-det').textContent = est === 'erro' && det ? `${sub} (${det})` : sub;
  $('#b-conectar').textContent = modo === 'sim' ? 'Reiniciar' : est === 'conectado' ? 'Desconectar' : 'Conectar';
  if (est === 'conectado') { tprint(modo === 'sim' ? '» simulação iniciada' : '» Black Pill conectada', 'ok'); iniciar(); }
  else if (est === 'perdida') { tprint('» conexão perdida', 'bang'); interromper('conexão perdida'); }
  if (est !== 'conectado') taxa = 0;
}
async function iniciar() {
  info = {}; ult = null; vbHist = [];
  Object.values(charts).forEach(c => c.clear());
  const L = link;
  enviar('', false);
  await esperar(150); if (link !== L) return; enviar('cfg');
  await esperar(350); if (link !== L) return; enviar('diag');
  await esperar(1200); if (link !== L) return; enviar('diag', false);
}
async function trocarModo(m) {
  interromper('troca de modo');
  if (link) { const l = link; link = null; await l.fechar(); }
  modo = m;
  $$('#seg-fonte button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === m)));
  $$('[data-so]').forEach(el => { el.hidden = el.dataset.so !== m; });
  ult = null; info = {};
  if (m === 'sim') { link = new SimLink(D, handlers); conexao('conectado'); }
  else { link = new SerialLink(handlers); conexao('desconectado'); link.reconectar().catch(() => {}); }
}
$$('#seg-fonte button').forEach(b => b.addEventListener('click', () => { if (b.dataset.v !== modo && !b.disabled) trocarModo(b.dataset.v); }));
$('#b-conectar').addEventListener('click', async () => {
  if (modo === 'sim') { trocarModo('sim'); return; }
  if (link && link.conectado) { interromper('desconectado'); await link.fechar(); return; }
  link = link || new SerialLink(handlers);
  try { await link.escolher(); } catch (e) { if (e.name !== 'NotFoundError') conexao('erro', e.message); else conexao('desconectado'); }
});
if (SerialLink.suportado) {
  navigator.serial.addEventListener('connect', () => { if (modo === 'placa' && link && !link.conectado) link.reconectar().catch(() => {}); });
} else {
  $('#sem-serial').hidden = false;
  $('#seg-fonte button[data-v="placa"]').disabled = true;
}

/* ================= condições ================= */
const media = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const mpuResponde = () => !!(info.diag && info.diag.whoami !== 0);
// por que um roteiro não pode começar agora ('' = pode)
function bloqueio(comMotor) {
  if (!link || !link.conectado) return 'Conecte a placa ou a simulação.';
  if (!ult) return 'Esperando a telemetria.';
  if (ensaio) return `Ensaio em andamento: ${ensaio.nome}.`;
  if (ult.estado !== 'PARADO') return 'Só com a placa em PARADO (use Parar).';
  if (comMotor) {
    if (!$('#chk-seguro').checked) return 'Marque a confirmação de segurança.';
    const v = media(vbHist);
    if (v < 9 || v > 16.5) return `Fonte em ${fmt(v, 2)} V, fora de 9 a 16,5 V: o firmware não liga o motor.`;
  }
  return '';
}
function desenharChecks() {
  const on = link && link.conectado;
  const it = [];
  if (!on || !ult) it.push(['pend', 'Placa', on ? 'esperando a telemetria' : 'sem conexão']);
  else it.push([taxa >= 150 ? 'ok' : 'warn', 'Telemetria', `${taxa} linhas/s · ${ult.estado}`]);
  if (on && ult) {
    const v = media(vbHist);
    it.push([v < 9 || v > 16.5 ? 'crit' : v > 13 || v < 11 ? 'warn' : 'ok', 'Fonte', `${fmt(v, 2)} V`]);
  }
  if (info.diag) {
    const de = info.diagAnt ? info.diag.erros - info.diagAnt.erros : 0;
    it.push(!mpuResponde() ? ['crit', 'MPU6050', 'não responde (WHO_AM_I = 0x00)']
      : de > 0 ? ['warn', 'MPU6050', `responde, com ${de} erros de I2C`]
      : ['ok', 'MPU6050', `WHO_AM_I = 0x${info.diag.whoami.toString(16)}${info.diag.whoami !== 0x68 ? ' (chip compatível)' : ''}`]);
  }
  if (info.i2c) {
    const i = info.i2c;
    const txt = `linhas SCL=${i.scl} SDA=${i.sda}` + (i.normal ? ` · normal: ${i.normal}` : '') + (i.trocada ? ` · trocada: ${i.trocada}` : '');
    it.push([/0x/.test(i.normal || '') ? 'ok' : 'crit', 'Varredura I2C', txt]);
  }
  $('#checks').innerHTML = it.map(([st, nome, txt]) => `<li class="ck ck-${st}"><i aria-hidden="true">${ICONE[st]}</i><div><b>${nome}</b><span>${txt}</span></div></li>`).join('');
  const bm = bloqueio(true), bp = bloqueio(false);
  $('#b-motor').disabled = !!bm; $('#b-demo').disabled = !!bm; const vm = +$('#m-pct').value / 100 * (media(vbHist) || 12);
  $('#n-motor').textContent = bm || (vm > 6 ? `${fmt(vm, 1)} V no motor: em vazio a roda passa de 2000 rpm, e o corte de rotação depende do encoder.` : `Gira a ${$('#m-pct').value} % (${fmt(vm, 1)} V no motor) por ${$('#m-dur').value} s em cada sentido escolhido e para entre eles.`);
  $('#n-motor').classList.toggle('aviso', !bm && vm > 6);
  notaDemo();
  $('#b-fonte').disabled = !!bp && !(ensaio && ensaio.tipo === 'fonte');
  $('#b-enc').disabled = !!bp;
  const be = bloqueio(false) || (!mpuResponde() ? 'O MPU6050 não responde: sem ângulo, o firmware não arma.' : !$('#chk-seguro').checked ? 'Marque a confirmação de segurança.' : '');
  $('#b-armar').disabled = !!be && !(link instanceof SimLink && !bloqueio(false));
  if (be && !(link instanceof SimLink)) $('#n-eq').textContent = be;
  else $('#n-eq').textContent = 'Armar calibra o giroscópio com o braço parado (1 s); em ARMADO, leve o braço com a mão até a vertical e o controle assume. Cada tentativa entra nos resultados.';
}
const ICONE = { ok: '✓', warn: '!', crit: '✕', run: '…', pend: '·' };
$('#chk-seguro').addEventListener('change', desenharChecks);

/* ================= registro dos ensaios ================= */
function comecar(nome, tipo) {
  ensaio = { nome, tipo, linhas: [], abortado: false, motivo: '', t0: new Date() };
  tprint(`» ${nome}`, 'ok');
  return ensaio;
}
function interromper(motivo) {
  if (!ensaio || ensaio.abortado) return;
  ensaio.abortado = true; ensaio.motivo = motivo;
  if (link && link.conectado) link.enviar('s');
}
const vivo = e => ensaio === e && !e.abortado && link && link.conectado;
// espera pelo relógio da placa (as abas de fundo atrasam os temporizadores do navegador)
async function aguardar(e, ms, sair = () => false) {
  const t0 = ult ? ult.t : 0, r0 = performance.now();
  while (vivo(e) && !sair() && (ult ? ult.t - t0 : 0) < ms && performance.now() - r0 < ms * 3 + 1500) await esperar(20);
}
function terminar(e, st, resumo, det) {
  if (ensaio === e) ensaio = null;
  if (e.abortado) { st = 'warn'; resumo = `interrompido: ${e.motivo}` + (resumo ? ` · ${resumo}` : ''); }
  resultados.unshift({ hora: e.t0, nome: e.nome, st, resumo, det, linhas: e.linhas, tipo: e.tipo });
  tprint(`» ${e.nome}: ${resumo}`, st === 'ok' ? 'ok' : 'bang');
  desenharResultados();
}
function desenharResultados() {
  $('#res-n').textContent = resultados.length ? `${resultados.length} ensaio${resultados.length > 1 ? 's' : ''} nesta sessão` : 'nenhum ensaio nesta sessão';
  const h = d => d.toLocaleTimeString('pt-BR');
  $('#res').innerHTML = resultados.map((r, i) => `<tr class="res-${r.st}">
    <td class="num">${h(r.hora)}</td><td><b>${r.nome}</b></td>
    <td><span class="tag tag-${r.st}">${ICONE[r.st]}</span> ${r.resumo}</td>
    <td class="det">${r.det || ''}</td>
    <td><button class="btn btn-sm" data-csv="${i}">CSV</button></td></tr>`).join('');
}
$('#res').addEventListener('click', ev => {
  const b = ev.target.closest('[data-csv]'); if (!b) return;
  const r = resultados[+b.dataset.csv]; if (!r) return;
  const t0 = r.linhas.length ? r.linhas[0][0] : 0;
  const cab = 't_pc_s,t_ms,estado,falha,theta_graus,vel_graus_s,roda_rpm,u_V,vbus_V,trim_graus,encoder,mensagem';
  const linhas = r.linhas.map(([t, l]) => {
    const tt = ((t - t0) / 1000).toFixed(3);
    const p = parseLinha(l.startsWith('> ') ? '' : l);
    if (p && p.tipo === 'D') return [tt, p.t, p.estado, p.falha, p.theta, p.vel, p.rpm, p.u, p.vbus, p.trim, p.enc, ''].join(',');
    return [tt, '', '', '', '', '', '', '', '', '', '', '"' + l.replace(/"/g, "'") + '"'].join(',');
  });
  const d = r.hora, p = n => String(n).padStart(2, '0');
  const nome = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}_${r.tipo}_${modo === 'sim' ? 'sim' : 'placa'}.csv`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([cab + '\n' + linhas.join('\n') + '\n'], { type: 'text/csv' }));
  a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

/* ================= 1. motor em malha aberta ================= */
// Roda uma sequência de passos {pct, ms}. Passos seguidos no mesmo sentido emendam (degrau);
// antes de inverter, manda s e espera a roda quase parar. Qualquer falha encerra.
async function rodarSequencia(nome, tipo, passos) {
  const e = comecar(nome, tipo);
  enviar('diag'); await aguardar(e, 400);
  const v0 = media(vbHist);
  const fases = [];
  for (let i = 0; i < passos.length && vivo(e); i++) {
    const { pct, ms } = passos[i], prox = passos[i + 1];
    const emenda = i > 0 && Math.sign(passos[i - 1].pct) === Math.sign(pct);
    if (!emenda && ult && Math.abs(ult.rpm) > 60) { tprint('» esperando a roda parar', 't'); await aguardar(e, 6000, () => ult && Math.abs(ult.rpm) < 60); }
    const f = { pct, n: 0, rpm: 0, u: 0, vmin: 99, vmax: 0, enc0: ult.enc, enc1: ult.enc, estados: new Set(), falhas: new Set() };
    fases.push(f);
    const ver = s => { f.n++; f.rpm = Math.max(f.rpm, Math.abs(s.rpm)); f.u = Math.max(f.u, Math.abs(s.u)); f.vmin = Math.min(f.vmin, s.vbus); f.vmax = Math.max(f.vmax, s.vbus); f.enc1 = s.enc; f.estados.add(s.estado); if (s.falha) f.falhas.add(s.falha); };
    ouvintes.add(ver);
    enviar(`m ${pct}`);
    await aguardar(e, ms, () => ult && ult.estado === 'FALHA');
    const segue = prox && Math.sign(prox.pct) === Math.sign(pct) && !f.falhas.size;
    if (!segue) { enviar('s'); await aguardar(e, 3000); }   // a fase inclui a roda girando solta depois do s
    ouvintes.delete(ver);
    if (f.falhas.size) { e.motivo = `falha ${[...f.falhas][0]}`; break; }
  }
  if (link && link.conectado) link.enviar('s');
  const fl = [...new Set(fases.flatMap(f => [...f.falhas]))];
  const det = `<table class="mini"><tr><th>passo</th><th class="num">u máx</th><th class="num">fonte</th><th class="num">rpm máx</th><th class="num">Δ encoder</th><th>estados</th></tr>` +
    fases.map(f => `<tr><td>${f.pct > 0 ? '+' : '−'}${Math.abs(f.pct)} %</td><td class="num">${fmt(f.u, 2)} V</td><td class="num">${fmt(f.vmin, 2)}–${fmt(f.vmax, 2)} V</td><td class="num">${fmt(f.rpm, 0)}</td><td class="num">${f.enc1 - f.enc0}</td><td>${[...f.estados].join(', ')}${f.falhas.size ? ' · falha ' + [...f.falhas].map(k => `${k} (${FALHAS[k]})`).join(', ') : ''}</td></tr>`).join('') + '</table>';
  let st = 'ok', resumo;
  if (fl.length) { st = 'crit'; resumo = `falha ${fl[0]}: ${FALHAS[fl[0]]}`; }
  else if (!fases.length || !fases.every(f => f.estados.has('MANUAL'))) { st = 'crit'; resumo = 'o firmware não entrou em MANUAL'; }
  else {
    const cont = fases.map(f => Math.abs(f.enc1 - f.enc0));
    resumo = `fonte ${fmt(v0, 2)} V · até ${fmt(Math.max(...fases.map(f => f.u)), 2)} V no motor · sem falha`;
    if (cont.every(c => c < 8)) { st = 'warn'; resumo += ' · encoder não contou'; }
  }
  terminar(e, st, resumo, det);
}
function ensaioMotor() {
  const pct = +$('#m-pct').value, ms = +$('#m-dur').value * 1000, sent = $('#m-sent').value;
  const sentidos = sent === 'pos' ? [1] : sent === 'neg' ? [-1] : [1, -1];
  return rodarSequencia(`Motor ${pct} %`, 'motor', sentidos.map(sg => ({ pct: sg * pct, ms })));
}
// demonstração: sobe em dois degraus num sentido, para, e repete no outro.
// "Forte" chega a 35 %: com a fonte de 16 V são 5,6 V no motor e ~1800 rpm, abaixo do corte de 2000 rpm.
const DEMOS = {
  normal: { nome: 'Demonstração do motor', degraus: [15, 25], ms: 2000 },
  forte: { nome: 'Demonstração forte do motor', degraus: [20, 35], ms: 2500 },
};
let demo = 'normal';
function notaDemo() {
  const d = DEMOS[demo], v = media(vbHist) || 12, [a, b] = d.degraus;
  $('#n-demo').textContent = `+${a} % e +${b} % (${fmt(d.ms / 1000, 1)} s cada), para e espera a roda; depois −${a} % e −${b} %. ` +
    `Com a fonte em ${fmt(v, 1)} V: até ${fmt(b / 100 * v, 1)} V no motor, cerca de ${Math.round(b / 100 * v * 320 / 100) * 100} rpm.`;
}
$$('#seg-demo button').forEach(b => b.addEventListener('click', () => {
  demo = b.dataset.v; $$('#seg-demo button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); notaDemo();
}));
$('#b-demo').addEventListener('click', () => {
  if (bloqueio(true)) return;
  const d = DEMOS[demo];
  rodarSequencia(d.nome, 'demo', [...d.degraus.map(p => ({ pct: p, ms: d.ms })), ...d.degraus.map(p => ({ pct: -p, ms: d.ms }))]);
});
$('#m-pct').addEventListener('input', () => { $('#o-pct').textContent = $('#m-pct').value + ' %'; });
$('#b-motor').addEventListener('click', () => { if (!bloqueio(true)) ensaioMotor(); });

/* ================= 2. monitor da fonte (procura mau contato) ================= */
async function monitorFonte() {
  const dur = +$('#f-dur').value * 1000;
  const e = comecar(`Monitor da fonte ${dur / 1000} s`, 'fonte');
  marca = ''; $$('#marcas button').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('#b-fonte').textContent = 'Encerrar o monitor';
  const vs = [], saltos = [], porMarca = {};
  let ref = null;
  const ver = s => {
    vs.push(s.vbus);
    if (ref === null) ref = s.vbus;
    // salto: diferença para a média recente (20 ms) maior que 0,3 V
    if (Math.abs(s.vbus - ref) > 0.3) {
      const ult3 = saltos[saltos.length - 1];
      if (!ult3 || s.t - ult3.t > 200) { saltos.push({ t: s.t, de: ref, para: s.vbus, marca }); porMarca[marca || 'sem marca'] = (porMarca[marca || 'sem marca'] || 0) + 1; tprint(`» salto ${fmt(ref, 2)} → ${fmt(s.vbus, 2)} V${marca ? ' · ' + marca : ''}`, 'bang'); }
    }
    ref = ref + (s.vbus - ref) * 0.25;
  };
  ouvintes.add(ver);
  await aguardar(e, dur, () => ult && ult.estado !== 'PARADO');
  ouvintes.delete(ver);
  $('#b-fonte').textContent = 'Monitorar a fonte';
  const min = Math.min(...vs), max = Math.max(...vs), m = media(vs);
  const det = `média ${fmt(m, 2)} V · mín ${fmt(min, 2)} V · máx ${fmt(max, 2)} V` +
    (saltos.length ? '<br>saltos por ponto: ' + Object.entries(porMarca).map(([k, n]) => `<b>${k}</b> ${n}`).join(' · ') : '');
  const st = saltos.length ? 'crit' : max - min > 0.3 ? 'warn' : 'ok';
  const resumo = saltos.length ? `${saltos.length} salto${saltos.length > 1 ? 's' : ''} na leitura (${fmt(min, 2)} a ${fmt(max, 2)} V)` : `estável: ${fmt(min, 2)} a ${fmt(max, 2)} V`;
  if (e.abortado && e.motivo === 'encerrado') e.abortado = false;
  terminar(e, st, resumo, det);
}
$('#b-fonte').addEventListener('click', () => {
  if (ensaio && ensaio.tipo === 'fonte') { ensaio.abortado = true; ensaio.motivo = 'encerrado'; return; }
  if (!bloqueio(false)) monitorFonte();
});
$$('#marcas button').forEach(b => b.addEventListener('click', () => {
  marca = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.m;
  $$('#marcas button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === marca)));
  if (ensaio && ensaio.tipo === 'fonte') { tprint(marca ? `» mexendo em: ${marca}` : '» sem marca', 't'); ensaio.linhas.push([performance.now(), '# marca: ' + (marca || '-')]); }
}));

/* ================= 3. encoder girado à mão ================= */
async function encoderMao() {
  const dur = +$('#e-dur').value * 1000;
  const e = comecar(`Encoder à mão ${dur / 1000} s`, 'encoder');
  let mn = Infinity, mx = -Infinity, ant = null, mudancas = 0, rpmPico = 0;
  const ver = s => { mn = Math.min(mn, s.enc); mx = Math.max(mx, s.enc); if (ant !== null && s.enc !== ant) mudancas++; ant = s.enc; rpmPico = Math.max(rpmPico, Math.abs(s.rpm)); };
  ouvintes.add(ver);
  await aguardar(e, dur, () => ult && ult.estado !== 'PARADO');
  ouvintes.delete(ver);
  const faixa = mx - mn;
  let st, resumo;
  if (faixa >= 40) { st = 'ok'; resumo = `conta: ${faixa} contagens (${fmt(faixa / CPR, 2)} volta)`; }
  else if (faixa <= 2 && (mudancas > 6 || rpmPico > 30)) { st = 'crit'; resumo = 'só oscila entre dois valores: um canal muda e o outro não (sensor desligado, sem sinal ou em fase com o outro)'; }
  else if (mudancas === 0 && rpmPico < 5) { st = 'crit'; resumo = 'nenhuma borda: os dois canais parados (ou a roda não girou)'; }
  else { st = 'warn'; resumo = `pouca contagem: ${faixa} em ${mudancas} mudanças`; }
  terminar(e, st, resumo, `encoder de ${mn} a ${mx} · ${mudancas} mudanças · pico de rotação ${fmt(rpmPico, 0)} rpm`);
}
$('#b-enc').addEventListener('click', () => { if (!bloqueio(false)) encoderMao(); });

/* ================= 4. equilíbrio (PID, LQR, LQI) ================= */
function syncLei() {
  $$('#seg-lei button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === info.lei)));
}
$$('#seg-lei button').forEach(b => b.addEventListener('click', () => enviar('lei ' + b.dataset.v)));
$('#b-armar').addEventListener('click', () => enviar('a'));
$('#b-s').addEventListener('click', parar);
$('#b-auto').addEventListener('click', () => { if (link instanceof SimLink) link.ligarEquilibrar(); });
$('#b-kl').addEventListener('click', () => link instanceof SimLink && link.peteleco(1));
$('#b-kr').addEventListener('click', () => link instanceof SimLink && link.peteleco(-1));
// cada armada vira um resultado: tempo em EQUILIBRA, pior ângulo, roda e como terminou
function acompanharEquilibrio(s) {
  const ativo = ['CALIBRA', 'ARMADO', 'EQUILIBRA'].includes(s.estado);
  if (ativo && !tentativa && !ensaio) {
    tentativa = { lei: info.lei, t0: s.t, tEq: null, dur: 0, th: 0, rpm: 0, u: 0, linhas: [], hora: new Date() };
    ensaio = { nome: `Equilíbrio ${NOME_LEI[info.lei] || ''}`.trim(), tipo: 'equilibrio', linhas: tentativa.linhas, abortado: false, t0: tentativa.hora };
  }
  if (!tentativa) return;
  if (s.estado === 'EQUILIBRA') {
    if (tentativa.tEq === null) tentativa.tEq = s.t;
    tentativa.dur = (s.t - tentativa.tEq) / 1000;
    tentativa.th = Math.max(tentativa.th, Math.abs(s.theta)); tentativa.rpm = Math.max(tentativa.rpm, Math.abs(s.rpm)); tentativa.u = Math.max(tentativa.u, Math.abs(s.u));
  }
  if (!ativo) {
    const T = tentativa, e = ensaio; tentativa = null;
    if (e.abortado && e.motivo === 'PARAR') e.abortado = false;   // no equilíbrio, parar é o fim normal
    const fim = s.estado === 'FALHA' ? `falha ${s.falha}: ${FALHAS[s.falha]}` : 'parado pelo comando';
    let st, resumo;
    if (T.tEq === null) { st = s.estado === 'FALHA' ? 'crit' : 'warn'; resumo = `não chegou a equilibrar · ${fim}`; }
    else { st = T.dur >= 10 ? 'ok' : 'warn'; resumo = `${fmt(T.dur, 1)} s em EQUILIBRA · ${fim}`; }
    terminar(e, st, resumo, T.tEq === null ? '' : `|θ| máx ${fmt(T.th, 2)}° · roda até ${fmt(T.rpm, 0)} rpm · motor até ${fmt(T.u, 2)} V`);
  }
}

/* ================= diagnóstico ================= */
$$('[data-cmd]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.cmd === 'i2c' && ult && ult.estado !== 'PARADO' && ult.estado !== 'FALHA') { tprint('» o i2c só roda com o motor parado', 'bang'); return; }
  enviar(b.dataset.cmd);
}));
$('#b-sinais').addEventListener('click', () => enviar('sinais'));
$('#cmdform').addEventListener('submit', ev => {
  ev.preventDefault(); const c = $('#cmd').value.trim(); $('#cmd').value = '';
  if (/^m\s/i.test(c) && !$('#chk-seguro').checked) { tprint('» marque a confirmação de segurança antes de girar o motor', 'bang'); return; }
  enviar(c);
});

/* ================= parar ================= */
function parar() {
  interromper('PARAR');
  if (link && link.conectado) { tprint('> s'); link.enviar('s'); }
  const b = $('#b-parar'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 180);
}
$('#b-parar').addEventListener('click', parar);
const digitando = el => el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && /^(text|search|)$/.test(el.type)));
window.addEventListener('keydown', e => { if (e.code === 'Space' && !digitando(e.target)) { e.preventDefault(); if (!e.repeat) parar(); } }, true);
window.addEventListener('keyup', e => { if (e.code === 'Space' && !digitando(e.target)) e.preventDefault(); }, true);

/* ================= leituras e laço ================= */
function leituras() {
  const s = ult, v = (x, d, u) => (s ? fmt(x, d) + u : '—');
  $('#r-est').textContent = s ? s.estado + (s.estado === 'FALHA' ? ` ${s.falha}` : '') : '—';
  $('#r-est').className = s && s.estado === 'FALHA' ? 'crit' : '';
  $('#r-vb').textContent = v(s && s.vbus, 2, ' V');
  $('#r-vb').className = s && (s.vbus < 9 || s.vbus > 16.5) ? 'crit' : '';
  $('#r-u').textContent = v(s && s.u, 2, ' V');
  $('#r-rpm').textContent = v(s && s.rpm, 0, ' rpm');
  $('#r-enc').textContent = s ? String(s.enc) : '—';
  $('#r-th').textContent = s && mpuResponde() ? fmt(s.theta, 1) + '°' : '—';
  $('#r-lei').textContent = info.lei ? NOME_LEI[info.lei] : '—';
  $('#r-ens').textContent = ensaio ? ensaio.nome : 'nenhum';
  $('#c-vb').textContent = v(s && s.vbus, 2, ' V');
  $('#c-u').textContent = v(s && s.u, 1, ' V');
  $('#c-rpm').textContent = v(s && s.rpm, 0, ' rpm');
  $('#c-th').textContent = s && mpuResponde() ? fmt(s.theta, 1) + '°' : '—';
  $('#conn-taxa').textContent = link && link.conectado && modo === 'placa' && taxa ? `${taxa} linhas/s` : '';
}
let last = performance.now(), frameN = 0, tTaxa = performance.now(), tCheck = 0;
function frame(now) {
  const dt = (now - last) / 1000; last = now;
  if (link instanceof SimLink) link.avancar(dt);
  if (now - tTaxa >= 1000) { taxa = Math.round(nD * 1000 / (now - tTaxa)); nD = 0; tTaxa = now; }
  if (++frameN % 2 === 0) { leituras(); Object.values(charts).forEach(c => c.draw(COL)); }
  if (now - tCheck > 250) { tCheck = now; desenharChecks(); }
  requestAnimationFrame(frame);
}
// em aba de fundo o requestAnimationFrame para: a simulação segue por um temporizador
setInterval(() => { if (document.hidden && link instanceof SimLink) { const now = performance.now(); link.avancar((now - last) / 1000); last = now; } }, 50);
desenharResultados();
trocarModo(modo);
requestAnimationFrame(frame);
