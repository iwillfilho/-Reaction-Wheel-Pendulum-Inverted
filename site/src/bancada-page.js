// Bancada ao vivo: a Black Pill pelo USB-C (Web Serial) ou o simulador, com checagem dos módulos,
// gráficos e 3D a partir da telemetria de 200 Hz, comandos da serial e gravação dos ensaios em CSV.
import { mountShell, $, $$, fmt, css } from './shell.js';
import { DEG, FALHAS, LEIS } from './sim-core.js';
import { criarCena } from './scene3d.js';
import { Strip } from './strip.js';
import { SerialLink, SimLink, parseLinha, lerInfo } from './bancada-link.js';
mountShell();

const D = await fetch('/dados/projeto.json').then(r => r.json());
const CPR = D.roda && D.roda.n_ranhuras ? 4 * D.roda.n_ranhuras : 160;
const NOME_LEI = { lqr: 'LQR', lqi: 'LQI', pid: 'PID' };
const esperar = ms => new Promise(r => setTimeout(r, ms));
// espera a condição (ou o tempo máximo), olhando a cada 50 ms
async function ate(cond, max) { const t0 = performance.now(); while (!cond() && performance.now() - t0 < max) await esperar(50); }

/* ================= estado ================= */
let modo = location.hash === '#sim' || !SerialLink.suportado ? 'sim' : 'placa';
let link = null, conectadoEm = 0;
let info = {}, ult = null, nD = 0, taxa = 0;
let vbHist = [];
let teste = null, resultado = { motor: null, encoder: null };
let gravando = false, gravacao = [], gravModo = '';

/* ================= terminal ================= */
const term = $('#term');
function tprint(msg, cls) {
  const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = msg;
  term.appendChild(d); while (term.childNodes.length > 200) term.removeChild(term.firstChild);
  term.scrollTop = term.scrollHeight;
}
function enviar(cmd, eco = true) {
  if (!link || !link.conectado) { tprint('» sem conexão', 'bang'); return false; }
  if (eco && cmd) tprint('> ' + cmd);
  return link.enviar(cmd);
}

/* ================= gráficos ================= */
const N = 2000;   // 10 s a 200 Hz
const charts = {
  th: new Strip($('#cv-th'), { n: N, min: -27, max: 27, ticks: [-25, -10, 0, 10, 25], lines: [{ v: 20, c: 'crit' }, { v: -20, c: 'crit' }], series: [{ c: 'trace' }, { c: 'trace2', dash: [3, 2], w: 1.2 }] }),
  rpm: new Strip($('#cv-rpm'), { n: N, min: -2400, max: 2400, ticks: [-2000, -1000, 0, 1000, 2000], lines: [{ v: 2000, c: 'crit' }, { v: -2000, c: 'crit' }], series: [{ c: 'accent' }] }),
  u: new Strip($('#cv-u'), { n: N, min: -13, max: 13, ticks: [-12, -6, 0, 6, 12], lines: [{ v: 11.4, c: 'warn' }, { v: -11.4, c: 'warn' }], series: [{ c: 'trace' }] }),
  vb: new Strip($('#cv-vb'), { n: N, min: 0, max: 18, ticks: [0, 6, 12, 18], lines: [{ v: 9, c: 'crit' }, { v: 16.5, c: 'crit' }], series: [{ c: 'ok' }] }),
};
let COL = {};
const readColors = () => { COL = { line: css('--line'), muted: css('--muted'), trace: css('--trace'), trace2: css('--trace2'), accent: css('--accent'), warn: css('--warn'), crit: css('--crit'), ok: css('--ok') }; };
readColors();

/* ================= dados que chegam ================= */
const handlers = {
  linha(l) {
    const r = parseLinha(l);
    if (!r) return;
    if (r.tipo === 'D') amostra(r); else mensagem(r.texto);
  },
  status: conexao,
};
function amostra(s) {
  ult = s; nD++;
  charts.th.push([s.theta, s.trim]); charts.rpm.push([s.rpm]); charts.u.push([s.u]); charts.vb.push([s.vbus]);
  vbHist.push(s.vbus); if (vbHist.length > 100) vbHist.shift();
  if (teste && teste.fase) { const f = teste.fase; f.rpm.push(s.rpm); f.estados.add(s.estado); if (s.falha) f.falhas.add(s.falha); }
  if (gravando) gravacao.push(s);
}
function mensagem(t) {
  const leiAntes = info.lei;
  lerInfo(t, info);
  const ruim = /ERRO|FALHA|falha|aviso|so muda|so com|INVERTIDO|insuficiente|use:/.test(t) && !/falha=nenhuma/.test(t);
  tprint(t, ruim ? 'bang' : /lei do equilibrio|OK/.test(t) ? 'ok' : 't');
  if (info.lei !== leiAntes) syncLei();
}

/* ================= conexão ================= */
const TXT = {
  placa: {
    conectando: ['Conectando…', 'abrindo a porta serial'],
    conectado: ['Black Pill conectada', 'USB-C · porta serial virtual'],
    desconectado: ['Desconectada', 'conecte a Black Pill pelo USB-C e clique em Conectar'],
    perdida: ['Conexão perdida', 'o cabo saiu ou a placa reiniciou; ao voltar, ela reconecta sozinha'],
    erro: ['A porta não abriu', 'feche outros programas que usam a porta (monitor serial) e tente de novo'],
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
  else if (est === 'perdida') { tprint('» conexão perdida', 'bang'); teste = null; }
  if (est !== 'conectado') { taxa = 0; }
}
function iniciar() {
  info = {}; ult = null; vbHist = []; resultado = { motor: null, encoder: null }; teste = null;
  Object.values(charts).forEach(c => c.clear());
  conectadoEm = performance.now();
  checagem();
}
async function checagem() {
  const L = link;
  info.diag = null; info.diagAnt = null; info.K = null; conectadoEm = performance.now();
  enviar('', false);                         // limpa a linha da placa antes do primeiro comando
  await esperar(150); if (link !== L) return; enviar('cfg');
  await esperar(350); if (link !== L) return; enviar('diag');
  await esperar(1200); if (link !== L) return; enviar('diag', false);
}
async function trocarModo(m) {
  if (link) { const l = link; link = null; await l.fechar(); }
  modo = m;
  $$('#seg-fonte button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === m)));
  $$('[data-so]').forEach(el => { el.hidden = el.dataset.so !== m; });
  ult = null; info = {}; resultado = { motor: null, encoder: null };
  if (m === 'sim') { link = new SimLink(D, handlers); conexao('conectado'); }
  else {
    link = new SerialLink(handlers); conexao('desconectado');
    link.reconectar().catch(() => {});
  }
}
$$('#seg-fonte button').forEach(b => b.addEventListener('click', () => { if (b.dataset.v !== modo && !b.disabled) trocarModo(b.dataset.v); }));
$('#b-conectar').addEventListener('click', async () => {
  if (modo === 'sim') { trocarModo('sim'); return; }
  if (link && link.conectado) { await link.fechar(); return; }
  link = link || new SerialLink(handlers);
  try { await link.escolher(); } catch (e) { if (e.name !== 'NotFoundError') conexao('erro', e.message); else conexao('desconectado'); }
});
if (SerialLink.suportado) {
  navigator.serial.addEventListener('connect', () => { if (modo === 'placa' && link && !link.conectado) link.reconectar().catch(() => {}); });
} else {
  $('#sem-serial').hidden = false;
  $('#seg-fonte button[data-v="placa"]').disabled = true;
}

/* ================= checagem ================= */
const ITENS = [['placa', 'Placa e telemetria'], ['firmware', 'Firmware'], ['cristal', 'Cristal de 25 MHz'], ['fonte', 'Fonte de 12 V'],
  ['mpu', 'MPU6050'], ['angulo', 'Ângulo do braço'], ['motor', 'Motor e IBT-2'], ['encoder', 'Encoder da roda']];
const media = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const vbMedia = () => media(vbHist);
const mpuOk = () => info.diag && info.diag.whoami === 0x68;
function avaliar(id) {
  const on = link && link.conectado, dt = (performance.now() - conectadoEm) / 1000;
  if (!on) return ['pend', '—'];
  switch (id) {
    case 'placa':
      if (taxa >= 150) return ['ok', `${taxa} linhas/s`];
      if (taxa > 0) return ['warn', `${taxa} linhas/s (o normal é 200)`];
      return dt < 1.5 ? ['run', 'esperando a telemetria'] : ['crit', 'conectada, mas sem telemetria'];
    case 'firmware':
      if (info.K && info.lei) return ['ok', `lei ${NOME_LEI[info.lei]} · K = ${info.K.map(k => fmt(k, 2)).join('  ')}`];
      return dt < 3 ? ['run', 'lendo a configuração'] : ['crit', 'não respondeu ao cfg'];
    case 'cristal':
      if (info.diag) return info.diag.cristal ? ['ok', 'relógio de 96 MHz pelo cristal'] : ['crit', 'relógio interno: o cristal não partiu'];
      return dt < 3 ? ['run', 'lendo o diag'] : ['crit', 'não respondeu ao diag'];
    case 'fonte': {
      if (!ult) return ['run', 'esperando a telemetria'];
      const v = vbMedia(), t = fmt(v, 2) + ' V';
      if (v < 9) return ['crit', `${t}: sem tensão, o motor não liga`];
      if (v > 16.5) return ['crit', `${t}: acima do limite de 16,5 V`];
      if (v > 13) return ['warn', `${t}: acima de 12 V, perto do limite`];
      if (v < 11) return ['warn', `${t}: abaixo de 12 V`];
      return ['ok', t];
    }
    case 'mpu': {
      if (!info.diag) return ['run', 'lendo o diag'];
      if (info.diag.whoami !== 0x68) return ['crit', 'não responde: confira SCL (B6), SDA (B7), 3V3 e GND'];
      if (!info.diagAnt) return ['run', 'conferindo os erros de I2C'];
      const de = info.diag.erros - info.diagAnt.erros;
      return de > 0 ? ['warn', `responde, mas com ${de} erros de I2C em ${fmt((info.diag.t - info.diagAnt.t) / 1000, 1)} s`] : ['ok', 'WHO_AM_I = 0x68, sem erros de I2C'];
    }
    case 'angulo':
      if (!mpuOk()) return ['pend', 'depende do MPU6050'];
      if (!ult) return ['run', 'esperando a telemetria'];
      return Math.abs(ult.theta) <= 26 ? ['ok', `θ = ${fmt(ult.theta, 1)}°, dentro dos batentes`] : ['warn', `θ = ${fmt(ult.theta, 1)}°: além dos batentes, confira o eixo do MPU6050`];
    case 'motor':
    case 'encoder':
      if (teste) return ['run', id === 'motor' ? 'girando a 20 %' : 'contando'];
      return resultado[id] || ['pend', 'aguardando o teste do motor'];
  }
  return ['pend', '—'];
}
const ICONE = { ok: '✓', warn: '!', crit: '✕', run: '…', pend: '·' };
function desenharChecks() {
  $('#checks').innerHTML = ITENS.map(([id, nome]) => {
    const [st, txt] = avaliar(id);
    return `<li class="ck ck-${st}"><i aria-hidden="true">${ICONE[st]}</i><div><b>${nome}</b><span>${txt}</span></div></li>`;
  }).join('');
  // o teste do motor só libera com tudo que ele precisa
  const v = vbMedia(), on = link && link.conectado;
  const porque = !on ? 'Conecte a placa ou a simulação.' : !$('#chk-seguro').checked ? 'Marque a confirmação acima para liberar o motor.'
    : !ult || v < 9 || v > 16.5 ? 'Tensão da fonte fora de 9 a 16,5 V: o firmware não liga o motor.'
    : ult.estado !== 'PARADO' ? 'Só com a placa em PARADO (mande Parar).' : teste ? 'Teste em andamento.' : '';
  $('#b-motor').disabled = !!porque;
  $('#motor-nota').textContent = porque || '20 % por 1,2 s em cada sentido, com pausa para a roda parar; o PARAR interrompe.';
}
$('#b-check').addEventListener('click', () => { if (link && link.conectado) { resultado = { motor: null, encoder: null }; checagem(); } });
$('#chk-seguro').addEventListener('change', desenharChecks);

async function testarMotor() {
  const L = link;
  teste = { fase: null, fases: [] };
  tprint('» teste do motor: 20 % em cada sentido', 't');
  await ate(() => !teste || link !== L || (ult && Math.abs(ult.rpm) < 60), 6000);   // roda parada antes de começar
  for (const sgn of [1, -1]) {
    if (!teste || link !== L) return;
    const f = { sgn, enc0: ult ? ult.enc : 0, enc1: 0, rpm0: ult ? ult.rpm : 0, rpm1: 0, rpm: [], estados: new Set(), falhas: new Set() };
    teste.fases.push(f); teste.fase = f;
    enviar(`m ${20 * sgn}`);
    // 1,2 s pelo relógio da placa (os temporizadores do navegador atrasam em aba de fundo)
    const t0 = ult ? ult.t : 0;
    await ate(() => !teste || link !== L || (ult && ult.t - t0 >= 1200), 4000);
    if (!teste || link !== L) return;
    f.enc1 = ult ? ult.enc : f.enc0; f.rpm1 = ult ? ult.rpm : f.rpm0; teste.fase = null;
    enviar('s');
    // a ponte desligada deixa a roda girar solta: espera ela quase parar antes de inverter
    await esperar(1500);
    await ate(() => !teste || link !== L || (ult && Math.abs(ult.rpm) < 60), 4000);
  }
  const fs = teste.fases; teste = null;
  const falhas = [...new Set(fs.flatMap(f => [...f.falhas]))];
  if (falhas.length) resultado.motor = ['crit', `falha ${falhas[0]}: ${FALHAS[falhas[0]]}`];
  else if (fs.every(f => f.estados.has('MANUAL'))) resultado.motor = ['ok', 'comandado nos dois sentidos, sem falha'];
  else resultado.motor = ['crit', 'o firmware não entrou em MANUAL'];
  const cont = fs.map(f => Math.abs(f.enc1 - f.enc0));
  // o comando acelera a roda no seu sentido, mesmo que ela ainda gire por inércia
  const sentido = fs.every(f => Math.sign(f.rpm1 - f.rpm0) === f.sgn);
  if (cont.every(c => c >= 8)) resultado.encoder = sentido ? ['ok', `${cont[0]} e ${cont[1]} contagens, sentido certo`] : ['warn', 'conta no sentido contrário: mande inv enc e fixe em board.h'];
  else resultado.encoder = ['warn', 'sem contagem: confira os sensores (A15, B3) e se o motor girou'];
  tprint(`» teste do motor: ${resultado.motor[1]} · encoder: ${resultado.encoder[1]}`, resultado.motor[0] === 'ok' ? 'ok' : 'bang');
}
$('#b-motor').addEventListener('click', () => { if (!teste) testarMotor(); });

/* ================= parar ================= */
function parar() {
  if (teste) { teste = null; resultado.motor = ['warn', 'teste interrompido pelo PARAR']; resultado.encoder = null; }
  if (link && link.conectado) { tprint('> s'); link.enviar('s'); }
  const b = $('#b-parar'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 180);
}
$('#b-parar').addEventListener('click', parar);
const digitando = el => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|)$/.test(el.type)));
// barra de espaço = PARAR em qualquer lugar (e nunca aciona o botão em foco)
window.addEventListener('keydown', e => { if (e.code === 'Space' && !digitando(e.target)) { e.preventDefault(); if (!e.repeat) parar(); } }, true);
window.addEventListener('keyup', e => { if (e.code === 'Space' && !digitando(e.target)) e.preventDefault(); }, true);

/* ================= operação, lei e motor ================= */
const seguro = () => {
  if ($('#chk-seguro').checked) return true;
  tprint('» marque a confirmação de segurança na checagem antes de girar o motor', 'bang'); return false;
};
$('#b-key').addEventListener('click', () => enviar('a'));
$('#b-stop').addEventListener('click', parar);
$('#b-hand').addEventListener('click', () => link instanceof SimLink && link.levarVertical());
$('#b-kl').addEventListener('click', () => link instanceof SimLink && link.peteleco(1));
$('#b-kr').addEventListener('click', () => link instanceof SimLink && link.peteleco(-1));
$('#b-reset').addEventListener('click', () => link instanceof SimLink && link.batente());
$('#b-auto').addEventListener('click', () => link instanceof SimLink && link.ligarEquilibrar());
function syncLei() {
  const l = info.lei;
  $$('#seg-lei button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === l)));
  $('#kline').textContent = !l ? '—' : l === 'lqr' ? `u = −K·[θ − trim, θ̇, ω]${info.K ? '  K = [' + info.K.map(k => fmt(k, 3)).join('  ') + ']' : ''}`
    : l === 'lqi' ? 'u = −K·[θ, θ̇, ω, φ] · a roda tende a parar' : 'PID em θ + malha externa na roda';
}
$$('#seg-lei button').forEach(b => b.addEventListener('click', () => enviar('lei ' + b.dataset.v)));
const rng = $('#rng-m');
const showM = () => { $('#o-m').textContent = (rng.value < 0 ? '−' : '') + Math.abs(rng.value) + ' %'; };
rng.addEventListener('input', showM); showM();
$('#b-m').addEventListener('click', () => { if (seguro()) enviar('m ' + rng.value); });
$('#b-m0').addEventListener('click', parar);
$('#cmdform').addEventListener('submit', e => {
  e.preventDefault(); const c = $('#cmd').value.trim(); $('#cmd').value = '';
  if (/^m\s/i.test(c) && !seguro()) return;
  enviar(c);
});

/* ================= gravação ================= */
function recInfo() {
  if (!gravacao.length) { $('#rec-info').textContent = gravando ? 'gravando…' : 'nenhum ensaio gravado'; return; }
  const s = (gravacao[gravacao.length - 1].t - gravacao[0].t) / 1000;
  $('#rec-info').textContent = `${gravando ? 'gravando · ' : ''}${gravacao.length} amostras · ${fmt(s, 1)} s · ${gravModo}`;
}
$('#b-rec').addEventListener('click', () => {
  gravando = !gravando;
  if (gravando) { gravacao = []; gravModo = modo === 'sim' ? 'simulação' : 'placa'; }
  $('#b-rec').textContent = gravando ? '■ Parar' : '● Gravar';
  $('#b-rec').classList.toggle('rec', gravando);
  $('#b-csv').disabled = gravando || !gravacao.length;
  recInfo();
});
$('#b-csv').addEventListener('click', () => {
  const cab = 't_ms,estado,falha,theta_graus,vel_graus_s,roda_rpm,u_V,vbus_V,trim_graus,encoder';
  const linhas = gravacao.map(s => [s.t, s.estado, s.falha, s.theta, s.vel, s.rpm, s.u, s.vbus, s.trim, s.enc].join(','));
  const blob = new Blob([cab + '\n' + linhas.join('\n') + '\n'], { type: 'text/csv' });
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ensaio_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}_${gravModo === 'placa' ? 'placa' : 'sim'}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});

/* ================= cena 3D e HUD ================= */
let three = null;
try {
  three = criarCena($('#viewport'), { medidas: D.cad.medidas });
} catch (e) {
  console.error(e);
  const d = document.createElement('div'); d.className = 'err3d';
  d.textContent = 'Não foi possível iniciar o WebGL neste navegador. A telemetria, os gráficos e os comandos continuam funcionando.';
  $('#viewport').appendChild(d);
}
$$('[data-cam]').forEach(b => b.addEventListener('click', () => three && three.flyTo(...three.CAMS[b.dataset.cam])));
const onTheme = () => { readColors(); three && three.theme(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onTheme);
new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

const POR_QUE = {
  PARADO: 'motor desligado · Armar para começar', CALIBRA: 'medindo o viés do giroscópio · braço parado',
  ARMADO: 'leve o braço até a vertical', MANUAL: 'motor em malha aberta',
};
let lastState = '';
function updateHud() {
  const on = link && link.conectado;
  const st = on && ult ? ult.estado : '—';
  if (st !== lastState) { $('#statePill').className = 'hud-card state-pill st-' + st; $('#stateName').textContent = st; lastState = st; }
  $('#stateWhy').textContent = !on ? 'sem conexão' : !ult ? 'esperando a telemetria'
    : st === 'EQUILIBRA' ? 'equilibrando · ' + (info.lei ? LEIS[info.lei] : '') : st === 'FALHA' ? `falha ${ult.falha}: ${FALHAS[ult.falha]} · roda freada` : POR_QUE[st] || '';
  const s = ult, v = (x, d, u) => (s ? fmt(x, d) + u : '—');
  $('#r-th').textContent = v(s && s.theta, 2, '°');
  $('#r-thd').textContent = v(s && s.vel, 1, ' °/s');
  const rr = $('#r-rpm'); rr.textContent = v(s && s.rpm, 0, ' rpm'); rr.className = s && Math.abs(s.rpm) > 1400 ? 'warn' : '';
  $('#r-u').textContent = v(s && s.u, 2, ' V');
  const rv = $('#r-vb'); rv.textContent = v(s && s.vbus, 2, ' V'); rv.className = s && (s.vbus < 9 || s.vbus > 16.5) ? 'crit' : s && (s.vbus < 11 || s.vbus > 13) ? 'warn' : '';
  $('#r-trim').textContent = v(s && s.trim, 2, '°');
  $('#r-enc').textContent = s ? String(s.enc) : '—';
  $('#r-lei').textContent = info.lei ? NOME_LEI[info.lei] : '—';
  $('#c-th').textContent = v(s && s.theta, 1, '°');
  $('#c-rpm').textContent = v(s && s.rpm, 0, ' rpm');
  $('#c-u').textContent = v(s && s.u, 1, ' V');
  $('#c-vb').textContent = v(s && s.vbus, 2, ' V');
  const al = [];
  if (s && s.estado === 'FALHA') al.push(`FALHA ${s.falha}: ${FALHAS[s.falha]}`);
  if (info.diag && info.diag.whoami !== 0x68) al.push('MPU6050 sem resposta');
  if (s && s.vbus < 9) al.push('Fonte desligada ou sem tensão');
  const html = al.map(a => `<div class="alert">${a}</div>`).join('');
  if ($('#alerts').innerHTML !== html) $('#alerts').innerHTML = html;
  $('#conn-taxa').textContent = on && modo === 'placa' && taxa ? `${taxa} linhas/s` : '';
  if (gravando) recInfo();
}

/* ================= laço ================= */
let last = performance.now(), frameN = 0, tTaxa = performance.now(), tCheck = 0;
function frame(now) {
  const dt = (now - last) / 1000; last = now;
  if (link instanceof SimLink) link.avancar(dt);
  if (now - tTaxa >= 1000) { taxa = Math.round(nD * 1000 / (now - tTaxa)); nD = 0; tTaxa = now; }
  if (three) {
    if (ult) {
      const phi = link instanceof SimLink ? link.B.phi : ult.enc * 2 * Math.PI / CPR;
      three.setPose(ult.theta * DEG, phi);
      three.setTelemetry({
        state: ult.estado, fault: ult.falha, t: now / 1000, phi,
        imuFalha: !!(info.diag && info.diag.whoami !== 0x68), fonteFora: ult.vbus < 9,
        duty: ult.vbus > 1 ? ult.u / ult.vbus : 0, enable: ult.u !== 0,
      });
    }
    three.render();
  }
  if (++frameN % 2 === 0) { updateHud(); Object.values(charts).forEach(c => c.draw(COL)); }
  if (now - tCheck > 250) { tCheck = now; desenharChecks(); }
  requestAnimationFrame(frame);
}
trocarModo(modo);
requestAnimationFrame(frame);
