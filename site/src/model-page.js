// Página de modelagem: parâmetros a partir das medidas, linearização, motor, LQR, LQI, PID e
// a comparação das três leis. Contas de sim-core.js (as mesmas de rwp/sim).
import { mountShell, $, $$, fmt, nf, onThemeChange } from './shell.js';
import { plot } from './plot.js';
import * as S from './sim-core.js';
mountShell();

const D = await fetch('/dados/projeto.json').then(r => r.json());
const DEG = S.DEG, RPM = S.RPM;
const B0 = S.brutos(D), K0 = S.derivar(B0);
let Bm = JSON.parse(JSON.stringify(B0));
let PES = { ...S.PESOS }, PID = { ...S.PID_PADRAO };
let K = K0, G = null;

const sci = (v, d = 2) => {
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(v))), m = v / Math.pow(10, e);
  if (e >= -2 && e <= 3) return nf(v, Math.max(0, d + 1 - Math.max(0, e)));
  return `${nf(m, d)}·10${String(e).replace('-', '⁻').replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])}`;
};
const kv = (el, rows) => { el.innerHTML = rows.map(([k, v, c]) => `<div><span>${k}</span><b class="${c || ''}">${v}</b></div>`).join(''); };
const delta = (a, b) => { const p = (a / b - 1) * 100; return Math.abs(p) < 0.05 ? '' : ` <span class="${Math.abs(p) > 10 ? 'warn' : 'muted'}" style="font-size:.78em">(${p > 0 ? '+' : '−'}${nf(Math.abs(p), 1)}%)</span>`; };
const sgn = v => fmt(v, Math.abs(v) < 0.01 ? 5 : Math.abs(v) < 1 ? 4 : Math.abs(v) < 100 ? 3 : 1);

/* ===================== 03 · medidas ===================== */
const mImp0 = D.roda.massa_impressa * 1000;
const MED = [
  ['p-R', () => Bm.motor.R, v => { Bm.motor.R = v; }, v => nf(v, 2) + ' Ω'],
  ['p-n0', () => Bm.motor.n0_rpm, v => { Bm.motor.n0_rpm = v; }, v => nf(v, 0) + ' rpm'],
  ['p-i0', () => Bm.motor.i0, v => { Bm.motor.i0 = v; }, v => nf(v, 2) + ' A'],
  ['p-mm', () => Bm.motor.massa * 1000, v => { Bm.motor.massa = v / 1000; }, v => nf(v, 0) + ' g'],
  ['p-mr', () => mImp0 * Bm.roda.preenchimento / B0.roda.preenchimento, v => { Bm.roda.preenchimento = B0.roda.preenchimento * v / mImp0; }, v => nf(v, 1) + ' g'],
  ['p-m8', () => Bm.roda.m_conjunto * 1000, v => { Bm.roda.m_conjunto = v / 1000; }, v => nf(v, 1) + ' g'],
  ['p-mf', () => Bm.roda.m_flange * 1000, v => { Bm.roda.m_flange = v / 1000; }, v => nf(v, 1) + ' g'],
  ['p-mb', () => Bm.p.m_braco * 1000, v => { Bm.p.m_braco = v / 1000; }, v => nf(v, 0) + ' g'],
  ['p-me', () => Bm.p.m_extras * 1000, v => { Bm.p.m_extras = v / 1000; }, v => nf(v, 0) + ' g'],
];
function syncMed() { for (const [id, get, , f] of MED) { $('#' + id).value = get(); $('#' + id.replace('p-', 'po-')).textContent = f(get()); } }
for (const [id, , set, f] of MED) $('#' + id).addEventListener('input', e => { set(+e.target.value); $('#' + id.replace('p-', 'po-')).textContent = f(+e.target.value); atualizar(); });
$('#p-reset').addEventListener('click', () => { Bm = JSON.parse(JSON.stringify(B0)); syncMed(); atualizar(); });

function renderParametros() {
  kv($('#par-kv'), [
    ['J (braço no pivô)', sci(K.J * 1000, 3) + ' g·m²' + delta(K.J, K0.J)],
    ['Mgl', nf(K.Mgl, 3) + ' N·m' + delta(K.Mgl, K0.Mgl)],
    ['I<sub>w</sub> (giro da roda)', nf(K.Iw * 1000, 3) + ' g·m²' + delta(K.Iw, K0.Iw)],
    ['massa total', nf(K.massaTotal * 1000, 0) + ' g' + delta(K.massaTotal, K0.massaTotal)],
    ['k<sub>e</sub> = k<sub>t</sub>', nf(K.ke, 4) + ' V·s/rad' + delta(K.ke, K0.ke)],
    ['polo instável √(Mgl/J)', nf(Math.sqrt(K.Mgl / K.J), 2) + ' rad/s'],
  ]);
  const rows = [
    ['l<sub>w</sub> pivô → eixo do motor', nf(K.l_w * 1000, 0) + ' mm'], ['massa da roda completa', nf(K.mw * 1000, 0) + ' g'],
    ['resistência R', nf(K.R, 2) + ' Ω'], ['indutância L', nf(K.L * 1000, 2) + ' mH'],
    ['atrito seco τ<sub>c</sub>', nf(K.tau_c * 1000, 2) + ' mN·m'], ['atrito viscoso b', sci(K.b, 2) + ' N·m·s/rad'],
    ['atrito do pivô b<sub>p</sub>', sci(K.bp, 2) + ' N·m·s/rad'], ['barramento', nf(K.v_bus, 1) + ' V · ' + nf(K.u_frac * 100, 0) + ' % aplicável'],
    ['período do laço', nf(K.ts * 1000, 0) + ' ms (1 kHz)'], ['encoder', K.cpr + ' contagens por volta'],
  ];
  $('#tbl-par tbody').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td class="num mono">${b}</td></tr>`).join('');
  const tot = K.pecas.reduce((s, p) => s + p[2], 0);
  $('#tbl-roda tbody').innerHTML = K.pecas.map(([n, m, i]) => `<tr><td>${n}</td><td class="num mono">${nf(m * 1000, 1)} g</td><td class="num mono">${sci(i * 1000, 3)} g·m²</td><td class="num mono">${nf(i / tot * 100, 0)} %</td></tr>`).join('');
}

/* ===================== 04 · linearização ===================== */
function renderLinear() {
  const { A, B } = S.linear(K);
  const mat = M => '[ ' + M.map(r => (Array.isArray(r) ? r : [r]).map(v => sgn(v).padStart(9)).join(' ')).join(' ;  ') + ' ]';
  $('#mat-AB').innerHTML = `A = ${mat(A)}<br><br>B = ${mat(B.map(v => [v]))}<br><br><span class="muted">x = [θ, θ̇, ω], u em volts</span>`;
  const pol = S.eigen(A).map(p => p[0]).sort((a, b) => b - a);
  kv($('#lin-kv'), [
    ['polos de malha aberta', pol.map(v => nf(v, 2)).join(' · ') + ' rad/s'], ['tempo de queda (1/polo)', nf(1000 / pol[0], 0) + ' ms'],
    ['posto de [B AB A²B]', '3 (controlável)'], ['período do laço', '1 ms'],
  ]);
}

/* ===================== 05 · motor ===================== */
function renderMotor() {
  const um = K.u_frac * K.v_bus, wmax = K.w_max, ti = K.kt * K.i_max;
  const ws = Array.from({ length: 121 }, (_, k) => -1.25 * wmax + k * 2.5 * wmax / 120);
  const up = ws.map(w => Math.min(ti, K.kt * (um - K.ke * w) / K.R)), dn = ws.map(w => Math.max(-ti, K.kt * (-um - K.ke * w) / K.R));
  const hold = K.Mgl * Math.sin(10 * DEG);
  plot($('#pl-motor'), {
    x: [-1.25 * wmax * RPM / 1000, 1.25 * wmax * RPM / 1000], y: [-ti * 1.5, ti * 1.5], xlabel: 'roda (krpm)', ylabel: 'τ (N·m)',
    series: [{ x: ws.map(w => w * RPM / 1000), y: up, c: 'accent' }, { x: ws.map(w => w * RPM / 1000), y: dn, c: 'accent' }],
    hlines: [{ v: ti, c: 'crit' }, { v: -ti, c: 'crit' }, { v: hold, c: 'ok' }, { v: -hold, c: 'ok' }],
    vlines: [{ v: wmax * RPM / 1000, c: 'warn' }, { v: -wmax * RPM / 1000, c: 'warn' }],
  });
  kv($('#mot-kv'), [
    ['corrente de partida', nf(K.v_bus / K.R, 1) + ' A'], ['torque máximo (10 A)', nf(K.tauMax, 3) + ' N·m'],
    ['inclinação estática máx.', nf(K.thetaEst / DEG, 1) + '°'], ['rotação em vazio', nf(K.w0 * RPM, 0) + ' rpm'],
    ['momento angular máx. da roda', nf(K.Iw * K.w_max, 3) + ' N·m·s'], ['constante elétrica L/R', nf(K.L / K.R * 1000, 2) + ' ms'],
  ]);
}

/* ===================== 06 · LQR ===================== */
const QS = [['q-th', 'theta', v => v * DEG, v => v / DEG, v => nf(v, 1) + '°'], ['q-thd', 'theta_dot', v => v, v => v, v => nf(v, 2) + ' rad/s'],
  ['q-om', 'omega', v => v, v => v, v => nf(v, 0) + ' rad/s'], ['q-u', 'u', v => v, v => v, v => nf(v, 1) + ' V']];
function syncQ() {
  for (const [id, k, , toUi, f] of QS) { $('#' + id).value = toUi(PES[k]); $('#' + id.replace('q-', 'qo-')).textContent = f(toUi(PES[k])); }
  $('#qo-th0').textContent = nf(+$('#q-th0').value, 1) + '°';
  $('#l-phi').value = PES.phi / (2 * Math.PI); $('#lo-phi').textContent = nf(PES.phi / (2 * Math.PI), 1) + ' voltas';
  $('#l-pp').value = PID.polo; $('#lo-pp').textContent = '−' + nf(PID.polo, 1) + ' rad/s';
}
for (const [id, k, fromUi, , f] of QS) $('#' + id).addEventListener('input', e => { PES[k] = fromUi(+e.target.value); $('#' + id.replace('q-', 'qo-')).textContent = f(+e.target.value); atualizar(); });
$('#q-th0').addEventListener('input', e => { $('#qo-th0').textContent = nf(+e.target.value, 1) + '°'; agendarResposta(); });
$('#q-reset').addEventListener('click', () => { PES = { ...S.PESOS }; PID = { ...S.PID_PADRAO }; syncQ(); atualizar(); });
$('#l-phi').addEventListener('input', e => { PES.phi = +e.target.value * 2 * Math.PI; $('#lo-phi').textContent = nf(+e.target.value, 1) + ' voltas'; atualizar(); });
$('#l-pp').addEventListener('input', e => { PID.polo = +e.target.value; $('#lo-pp').textContent = '−' + nf(PID.polo, 1) + ' rad/s'; atualizar(); });

let tResp = 0, tMax = 0;
function agendarResposta() { clearTimeout(tResp); tResp = setTimeout(renderResposta, 80); clearTimeout(tMax); tMax = setTimeout(renderMaximo, 400); }
const ganhosSim = () => Object.fromEntries(Object.entries(G).filter(([k]) => !k.startsWith('_')));
function renderResposta() {
  const th0 = +$('#q-th0').value * DEG;
  const r = S.ensaio(D, { lei: 'lqr', theta0: th0, T: 4, brutos: Bm, ganhos: ganhosSim(), passo: 5 });
  const ym = Math.max(3, th0 / DEG * 1.25);
  plot($('#pl-lqr-th'), { x: [0, 4], y: [-ym * 0.5, ym], xlabel: 't (s)', ylabel: 'θ (°)', series: [{ x: r.t, y: r.th, c: 'trace' }, { x: r.t, y: r.ref, c: 'trace2', dash: [4, 3] }], hlines: [{ v: 0, c: 'muted' }] });
  const um = K.u_frac * K.v_bus;
  plot($('#pl-lqr-u'), { x: [0, 4], y: [-um * 1.15, um * 1.15], xlabel: 't (s)', ylabel: 'u (V) · i (A)', series: [{ x: r.t, y: r.u, c: 'accent' }, { x: r.t, y: r.i, c: 'ok', w: 1.2 }], hlines: [{ v: um, c: 'warn' }, { v: -um, c: 'warn' }] });
  let ac = 0; r.th.forEach((v, k) => { if (Math.abs(v) > 0.5) ac = r.t[k]; });
  const pol = S.polosS(G._lqr.Acl, K.ts);
  kv($('#lqr-kv'), [
    ['resultado', r.caiu || r.estado !== 'EQUILIBRA' ? '<span class="crit">caiu (falha ' + r.falha + ')</span>' : 'equilibra', ''],
    ['acomodação (|θ| < 0,5°)', r.caiu ? '—' : nf(ac, 2) + ' s'], ['|u| máximo', nf(Math.max(...r.u.map(Math.abs)), 1) + ' V'],
    ['corrente máx.', nf(r.maxI, 1) + ' A'], ['roda máx.', nf(r.maxRpm, 0) + ' rpm'],
    ['polos (rad/s)', pol.map(p => nf(p[0], 1) + (Math.abs(p[1]) > 0.01 ? ' ± ' + nf(Math.abs(p[1]), 1) + 'j' : '')).join(' · ')],
    ['θ<sub>0</sub> máx. recuperável', '…'],
  ]);
}
function renderMaximo() {
  let lo = 0, hi = 28 * DEG;
  const ok = th => { const r = S.ensaio(D, { lei: 'lqr', theta0: th, T: 2.5, brutos: Bm, ganhos: ganhosSim(), realista: false, passo: 50 }); return !r.caiu && r.estado === 'EQUILIBRA' && Math.abs(r.th[r.th.length - 1]) < 1 && r.maxRpm < K.w_max * RPM; };
  for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
  const el = $('#lqr-kv div:last-child b'); if (el) el.innerHTML = nf(lo / DEG, 1) + '° <span class="muted" style="font-size:.78em">(estático ' + nf(K.thetaEst / DEG, 1) + '°)</span>';
}

/* ===================== 07 · LQI e PID ===================== */
function renderLeis() {
  $('#lqr-k').textContent = `K = [${[G.k1, G.k2, G.k3].map(sgn).join('  ')}]  (V/rad, V·s/rad, V·s/rad)`;
  $('#lqi-k').textContent = `K_I = [${[G.q1, G.q2, G.q3, G.q4].map(sgn).join('  ')}]`;
  $('#pid-k').textContent = `kp ${sgn(G.kp)} · ki ${sgn(G.ki)} · kd ${sgn(G.kd)} · kw ${sgn(G.kw)} · kwi ${sgn(G.kwi)}`;
  const ma = S.eigen(S.linear(K).A), l3 = S.polosS(G._lqr.Acl, K.ts), l4 = S.polosS(G._lqi.Acl, K.ts);
  const all = [...ma, ...l3, ...l4, [-PID.polo, 0]];
  const R = Math.min(140, Math.max(20, ...all.map(p => Math.hypot(p[0], p[1])))) * 1.15;
  plot($('#pl-polos'), {
    x: [-R, R * 0.3], y: [-R * 0.3, R * 0.3], equal: true, xlabel: 'Re s (rad/s)', ylabel: 'Im s',
    marks: [...ma.map(p => ({ x: p[0], y: p[1], c: 'crit', shape: 'x', r: 6 })), ...l3.map(p => ({ x: p[0], y: p[1], c: 'trace', r: 6 })),
      ...l4.map(p => ({ x: p[0], y: p[1], c: 'ok', r: 4 })), { x: -PID.polo, y: 0, c: 'warn', r: 5 }],
  });
}

/* ===================== 08 · comparação (Python) ===================== */
function renderComparacao() {
  const cores = { lqr: 'trace', lqi: 'ok', pid: 'warn' };
  const media = (y, n) => y.map((_, k) => { const a = Math.max(0, k - n + 1); let s = 0; for (let j = a; j <= k; j++) s += y[j]; return s / (k - a + 1); });
  const sw = Object.entries(D.leis).map(([l, v]) => ({ x: v.curvas.vies2.t, y: media(v.curvas.vies2.rpm, 10), c: cores[l] }));
  sw.push({ x: D.lqr_sem_trim.curva.t, y: media(D.lqr_sem_trim.curva.rpm, 10), c: 'muted', dash: [4, 3] });
  plot($('#pl-cmp-w'), { x: [0, 20], y: [-450, 120], xlabel: 't (s)', ylabel: 'roda (rpm)', series: sw, hlines: [{ v: 0, c: 'muted' }] });
  const st = Object.entries(D.leis).map(([l, v]) => ({ x: v.curvas.peteleco.t, y: v.curvas.peteleco.theta, c: cores[l] }));
  plot($('#pl-cmp-th'), { x: [0, 4], y: [-5, 5], xlabel: 't (s)', ylabel: 'θ (°)', series: st, hlines: [{ v: 0, c: 'muted' }] });
  $('#tbl-cmp tbody').innerHTML = Object.entries(D.leis).map(([l, v]) => {
    const ok = v.robustez.filter(r => r.ok).length;
    return `<tr><td><b>${v.nome}</b></td><td class="num mono">${nf(v.roda_10s_rpm, 0)} rpm</td><td class="num mono">${nf(Math.abs(v.voltas), 1)}</td><td class="num mono">${nf(v.pico_solto_rpm, 0)} rpm</td><td class="num mono">${ok}/${v.robustez.length}</td><td class="num mono">${nf(v.theta_max, 1)}°</td></tr>`;
  }).join('') + `<tr><td>PID só em θ</td><td class="num mono" colspan="5"><span class="crit">com o MPU 2° torto, a roda chega a ${nf(D.pid_so_theta.pico_rpm, 0)} rpm e o braço cai</span></td></tr>` +
    `<tr><td>LQR sem auto-ajuste</td><td class="num mono">${nf(D.lqr_sem_trim.roda_fim_rpm, 0)} rpm</td><td class="num mono muted" colspan="4">a roda não para</td></tr>`;
  const L = D.leis;
  $('#cmp-callout').innerHTML = `<b>O LQI para a roda em segundos: ${nf(Math.abs(L.lqi.voltas), 1)} voltas contra ${nf(Math.abs(L.pid.voltas), 0)} do PID e ${nf(Math.abs(L.lqr.voltas), 0)} do LQR com auto-ajuste.</b> ` +
    `O LQR é o mais suave depois de um peteleco, porque não tenta devolver a roda ao ângulo de partida. As três recuperam praticamente a mesma inclinação (${nf(L.lqi.theta_max, 1)}° a ${nf(L.pid.theta_max, 1)}°): quem limita é o torque do motor, não a lei. Todas equilibram nos ${L.lqr.robustez.length} casos com parâmetros errados.`;
}

/* ===================== laço ===================== */
function atualizar() {
  K = S.derivar(Bm); G = S.projetar(K, PES, PID);
  renderParametros(); renderLinear(); renderMotor(); renderLeis(); agendarResposta();
}
syncMed(); syncQ(); atualizar(); renderComparacao();
let rz = 0;
const redraw = () => { clearTimeout(rz); rz = setTimeout(() => { renderMotor(); renderLeis(); renderResposta(); renderComparacao(); }, 150); };
window.addEventListener('resize', redraw); onThemeChange(redraw);
