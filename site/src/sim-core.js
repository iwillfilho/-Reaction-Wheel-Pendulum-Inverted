// Núcleo da simulação, portado do repositório do grupo (rwp/):
//   derivar()  ← sim/params.py      (J, Mgl, I_w, kt, atritos a partir das medidas)
//   Planta     ← sim/model.py       (Euler-Lagrange + motor com indutância)
//   projetar() ← sim/controlador.py (LQR, LQI e PID; pesos de Bryson)
//   Firmware   ← firmware/lib/control/rwp_control.c (estimadores, máquina de estados, proteções, 3 leis)
//   Bancada    ← sim/simulacao.py   (sensores com ruído e atraso, batentes, mão que leva o braço à vertical)
// Os valores nominais vêm de public/dados/projeto.json, gerado a partir de rwp/sim/params.py.

export const G = 9.81, RHO_PETG = 1270, RPM = 60 / (2 * Math.PI), DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/* ===================== parâmetros (params.py) ===================== */
export function brutos(D) {
  const m = D.motor, r = D.roda, p = D.pendulo;
  return {
    motor: { v_nom: m.v_nom, R: m.R, L: m.L, n0_rpm: m.n0_rpm, i0: m.i0, J_rotor: m.J_rotor, massa: m.massa, raio: m.raio, frac_coulomb: m.frac_coulomb },
    roda: Object.fromEntries(['n_parafusos', 'm_conjunto', 'r_parafusos', 'aro_dentro', 'aro_fora', 'espessura', 'r_cubo', 'esp_alma', 'n_raios',
      'larg_raio', 'aleta', 'esp_aleta', 'n_ranhuras', 'furo_m8', 'preenchimento', 'm_flange'].map(k => [k, r[k]])),
    p: { l_w: p.l_w, m_braco: p.m_braco, frac_cm_braco: p.frac_cm_braco, m_extras: p.m_extras, l_extras: p.l_extras, b_p: p.b_p,
      v_bus: p.v_bus, u_frac: p.u_frac, i_max: p.i_max, w_max: p.w_max, ts: p.ts },
  };
}

export function pecasRoda(r) {
  const rho = RHO_PETG * r.preenchimento;
  const ro = r.r_parafusos + r.aro_fora, ri = r.r_parafusos - r.aro_dentro;
  const mAro = rho * Math.PI * (ro * ro - ri * ri) * r.espessura;
  const mFuro = rho * Math.PI * (r.furo_m8 / 2) ** 2 * r.espessura;
  const iAro = 0.5 * mAro * (ro * ro + ri * ri) - r.n_parafusos * mFuro * r.r_parafusos ** 2;
  const comp = ri - r.r_cubo, mRaio = rho * comp * r.larg_raio * r.esp_alma, rcm = r.r_cubo + comp / 2;
  const mCubo = rho * Math.PI * r.r_cubo ** 2 * r.esp_alma;
  const ra = ro + r.aleta, mAleta = 0.5 * rho * Math.PI * (ra * ra - ro * ro) * r.esp_aleta;
  const mPar = r.n_parafusos * r.m_conjunto;
  return [
    ['aro', mAro - r.n_parafusos * mFuro, iAro],
    ['raios', r.n_raios * mRaio, r.n_raios * mRaio * (comp * comp / 12 + rcm * rcm)],
    ['cubo', mCubo, 0.5 * mCubo * r.r_cubo ** 2],
    ['anel do encoder', mAleta, 0.5 * mAleta * (ra * ra + ro * ro)],
    ['parafusos M8', mPar, mPar * r.r_parafusos ** 2],
    ['flange', r.m_flange, 0.5 * r.m_flange * 0.011 ** 2],
  ];
}

export function derivar(B) {
  const m = B.motor, r = B.roda, p = B.p;
  const w0 = m.n0_rpm * 2 * Math.PI / 60;
  const ke = (m.v_nom - m.R * m.i0) / w0, kt = ke, tauAt = kt * m.i0;
  const pecas = pecasRoda(r);
  const mw = pecas.reduce((s, x) => s + x[1], 0), Iw = pecas.reduce((s, x) => s + x[2], 0) + m.J_rotor;
  const J = (m.massa + mw) * p.l_w ** 2 + 0.5 * m.massa * m.raio ** 2 + p.m_braco * p.l_w ** 2 / 3 + p.m_extras * p.l_extras ** 2;
  const Mgl = G * ((m.massa + mw) * p.l_w + p.m_braco * p.frac_cm_braco * p.l_w + p.m_extras * p.l_extras);
  const uMax = p.u_frac * p.v_bus, tauMax = kt * Math.min(p.i_max, uMax / m.R);
  return {
    ...p, R: m.R, L: m.L, ke, kt, w0, i0: m.i0,
    tau_c: m.frac_coulomb * tauAt, b: (1 - m.frac_coulomb) * tauAt / w0, b_lin: tauAt / w0,
    Iw, mw, J, Mgl, bp: p.b_p, uMax, tauMax, thetaEst: Math.asin(Math.min(1, tauMax / Mgl)),
    massaTotal: m.massa + mw + p.m_braco + p.m_extras, cpr: 4 * r.n_ranhuras, pecas, motorMassa: m.massa,
  };
}

// Erros de parâmetro de sim/lqr_design.py (VARIACOES): {"motor__R": 1.4, ...}
export function variar(B, fatores) {
  const C = JSON.parse(JSON.stringify(B));
  for (const [k, f] of Object.entries(fatores || {})) {
    if (k.startsWith('motor__')) C.motor[k.slice(7)] *= f;
    else if (k.startsWith('roda__')) C.roda[k.slice(6)] *= f;
    else C.p[k] *= f;
  }
  return C;
}

/* ===================== modelo (model.py) ===================== */
export function linear(K) {
  const { J, Iw, Mgl, bp } = K, c = K.kt * K.ke / K.R + K.b_lin, g = K.kt / K.R;
  return {
    A: [[0, 1, 0], [Mgl / J, -bp / J, c / J], [-Mgl / J, bp / J, -c * (1 / Iw + 1 / J)]],
    B: [0, -g / J, g * (1 / Iw + 1 / J)],
  };
}

/* ===================== álgebra pequena ===================== */
const mm = (X, Y) => X.map((r, i) => Y[0].map((_, j) => r.reduce((s, _, k) => s + X[i][k] * Y[k][j], 0)));
const madd = (X, Y) => X.map((r, i) => r.map((v, j) => v + Y[i][j]));
const msc = (X, s) => X.map(r => r.map(v => v * s));
const tr = X => X[0].map((_, j) => X.map(r => r[j]));
const eye = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
const mv = (X, v) => X.map(r => r.reduce((s, x, k) => s + x * v[k], 0));

export function c2d(Ac, Bc, dt) {
  const n = Ac.length, I = eye(n);
  let Ad = I, term = I, Bs = msc(I, dt), tb = msc(I, dt);
  for (let k = 1; k <= 12; k++) { term = msc(mm(term, Ac), dt / k); Ad = madd(Ad, term); tb = msc(mm(tb, Ac), dt / (k + 1)); Bs = madd(Bs, tb); }
  return { Ad, Bd: mv(Bs, Bc) };
}
export function dlqr(Ad, Bd, qdiag, r) {
  const n = Ad.length, Q = qdiag.map((q, i) => eye(n)[i].map(v => v * q));
  let Pm = Q, K = Array(n).fill(0);
  for (let it = 0; it < 60000; it++) {
    const PA = mm(Pm, Ad), PB = mv(Pm, Bd);
    const BPB = Bd.reduce((s, v, k) => s + v * PB[k], 0);
    const BPA = Ad[0].map((_, j) => Bd.reduce((s, v, k) => s + v * PA[k][j], 0));
    K = BPA.map(v => v / (r + BPB));
    const AtPA = mm(tr(Ad), PA), AtPB = Ad[0].map((_, i) => Ad.reduce((s, row, k) => s + row[i] * PB[k], 0));
    const Pn = AtPA.map((row, i) => row.map((v, j) => v - AtPB[i] * BPA[j] / (r + BPB) + Q[i][j]));
    let d = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d = Math.max(d, Math.abs(Pn[i][j] - Pm[i][j]) / (1 + Math.abs(Pm[i][j])));
    Pm = Pn; if (d < 1e-13) break;
  }
  return { K, Ad, Bd, Acl: Ad.map((row, i) => row.map((v, j) => v - Bd[i] * K[j])) };
}

/* ===================== projeto dos ganhos (controlador.py) ===================== */
export const PESOS = { theta: 3 * DEG, theta_dot: 0.5, omega: 50, u: 11.4, phi: 2 * Math.PI * 3 };
export const PID_PADRAO = { polo: 15, kw: 1e-3, kwi: 2.5e-4, i_max: 0.02 };
const TAU_TRIM = 8, TRIM_MAX = 4 * DEG, FC_OMEGA = 30, TAU_CF = 0.5;

export function projetar(K, pesos = PESOS, pid = PID_PADRAO) {
  const { A, B } = linear(K), ts = K.ts;
  const l3 = dlqr(...Object.values(c2d(A, B, ts)), [1 / pesos.theta ** 2, 1 / pesos.theta_dot ** 2, 1 / pesos.omega ** 2], 1 / pesos.u ** 2);
  const A4 = [[...A[0], 0], [...A[1], 0], [...A[2], 0], [0, 0, 1, 0]];
  const l4 = dlqr(...Object.values(c2d(A4, [...B, 0], ts)), [1 / pesos.theta ** 2, 1 / pesos.theta_dot ** 2, 1 / pesos.omega ** 2, 1 / pesos.phi ** 2], 1 / pesos.u ** 2);
  const [k1, k2, k3] = l3.K, kef = K.ke + K.R * K.b_lin / K.kt;
  const g = K.kt / K.R, s = pid.polo;
  return {
    k1, k2, k3, ts, u_frac: K.u_frac, i_max: K.i_max, ke: K.ke, R: K.R,
    trim_ganho: -(k3 + kef) / (k1 * TAU_TRIM), trim_max: TRIM_MAX,
    alfa_w: 1 - Math.exp(-2 * Math.PI * FC_OMEGA * ts), alfa_cf: TAU_CF / (TAU_CF + ts), rad_por_contagem: 2 * Math.PI / K.cpr,
    q1: l4.K[0], q2: l4.K[1], q3: l4.K[2], q4: l4.K[3],
    kp: (K.Mgl + 3 * s * s * K.J) / g, ki: s ** 3 * K.J / g, kd: 3 * s * K.J / g, kw: pid.kw, kwi: pid.kwi, pid_i_max: pid.i_max,
    _lqr: l3, _lqi: l4,
  };
}
export const polosS = (Acl, ts) => eigen(Acl).map(([re, im]) => { const r = Math.hypot(re, im); return [Math.log(r) / ts, Math.atan2(im, re) / ts]; }).sort((a, b) => a[0] - b[0]);

// autovalores de matriz real pequena (QR com deslocamento, Hessenberg implícito simples)
export function eigen(M) {
  const n = M.length; let A = M.map(r => r.slice());
  for (let it = 0; it < 600; it++) {
    const mu = A[n - 1][n - 1];
    const S = A.map((r, i) => r.map((v, j) => v - (i === j ? mu : 0)));
    const { Q, R } = qr(S);
    A = mm(R, Q).map((r, i) => r.map((v, j) => v + (i === j ? mu : 0)));
  }
  const out = []; let i = 0;
  while (i < n) {
    if (i < n - 1 && Math.abs(A[i + 1][i]) > 1e-9 * (Math.abs(A[i][i]) + Math.abs(A[i + 1][i + 1]) + 1e-30)) {
      const a = A[i][i], b = A[i][i + 1], c = A[i + 1][i], d = A[i + 1][i + 1];
      const tr2 = (a + d) / 2, det = a * d - b * c, disc = tr2 * tr2 - det;
      if (disc < 0) { out.push([tr2, Math.sqrt(-disc)], [tr2, -Math.sqrt(-disc)]); } else { out.push([tr2 + Math.sqrt(disc), 0], [tr2 - Math.sqrt(disc), 0]); }
      i += 2;
    } else { out.push([A[i][i], 0]); i++; }
  }
  return out;
}
function qr(A) {
  const n = A.length, Q = eye(n), R = A.map(r => r.slice());
  for (let j = 0; j < n - 1; j++) for (let i = n - 1; i > j; i--) {
    const a = R[i - 1][j], b = R[i][j]; if (Math.abs(b) < 1e-300) continue;
    const r = Math.hypot(a, b), c = a / r, s = b / r;
    for (let k = 0; k < n; k++) {
      const x = R[i - 1][k], y = R[i][k]; R[i - 1][k] = c * x + s * y; R[i][k] = -s * x + c * y;
      const u = Q[k][i - 1], v = Q[k][i]; Q[k][i - 1] = c * u + s * v; Q[k][i] = -s * u + c * v;
    }
  }
  return { Q, R };
}

/* ===================== firmware (rwp_control.c) ===================== */
export const ESTADOS = ['PARADO', 'CALIBRA', 'ARMADO', 'EQUILIBRA', 'MANUAL', 'FALHA'];
export const FALHAS = ['nenhuma', 'inclinação', 'rotação da roda', 'MPU6050', 'sem tensão', 'sobretensão', 'motor travado'];
export const LEIS = { lqr: 'LQR + auto-ajuste', lqi: 'LQI', pid: 'PID + malha da roda' };
const N_EVENTS = 16, BASE_MIN = 8, BASE_MAX = 100;

export class Firmware {
  constructor(g, fw) {
    this.g = { ...g, lei: g.lei || 'lqr' };
    this.fw = fw;   // {theta_corte, theta_engate, thetadot_engate, vbus_min, vbus_max, manual_duty_max, T_*}
    this.state = 'PARADO'; this.fault = 0;
    this.theta = 0; this.thetaDot = 0; this.omega = 0; this.wRaw = 0; this.bias = 0; this.trim = 0;
    this.cntPrev = 0; this.now = 0; this.evT = [0]; this.evC = [0];
    this.tState = 0; this.nCalib = 0; this.cSum = 0; this.cMin = 0; this.cMax = 0;
    this.nEngage = 0; this.nOver = 0; this.nImuMiss = 0; this.nVlow = 0; this.nSat = 0; this.manualDuty = 0;
    this.resetInt();
  }
  ticks(s) { return Math.round(s / this.g.ts); }
  resetInt() { this.phiRef = this.cntPrev * this.g.rad_por_contagem; this.zPrev = 0; this.iE = 0; this.ref = 0; this.intSat = false; }
  setLaw(l) { if (this.state === 'EQUILIBRA' || !LEIS[l]) return false; this.g.lei = l; this.resetInt(); return true; }
  enter(s) {
    this.state = s; this.tState = 0; this.nEngage = this.nOver = this.nVlow = this.nSat = 0;
    if (s === 'CALIBRA') { this.nCalib = 0; this.cSum = 0; }
    if (s === 'PARADO') this.fault = 0;
    if (s === 'EQUILIBRA') this.resetInt();
  }
  fail(f) { this.enter('FALHA'); this.fault = f; }
  forceBalance(theta0) {   // rwp_test_force_balance: começa equilibrando (ensaio "soltar a theta0")
    Object.assign(this, { state: 'EQUILIBRA', fault: 0, theta: theta0, thetaDot: 0, omega: 0, wRaw: 0, bias: 0, trim: 0, cntPrev: 0, now: 0, tState: 0 });
    this.evT = [0]; this.evC = [0]; this.nEngage = this.nOver = this.nImuMiss = this.nVlow = this.nSat = 0; this.resetInt();
  }
  lqrLaw(th, thd, om, vbus) {
    const g = this.g; let u = -(g.k1 * th + g.k2 * thd + g.k3 * om);
    const bemf = g.ke * om; u = clamp(u, bemf - g.R * g.i_max, bemf + g.R * g.i_max);
    const um = g.u_frac * vbus; return clamp(u, -um, um);
  }
  phiMax() {
    const g = this.g;
    if (g.lei === 'lqi' && g.q4) return g.trim_max * Math.abs(g.q1 / g.q4);
    if (g.lei === 'pid' && g.kwi) return g.trim_max / g.kwi;
    return 1e30;
  }
  balanceLaw(th, thd, om, phi, vbus) {   // rwp_balance_law
    const g = this.g; let z = phi - this.phiRef;
    if (this.intSat) { z = this.zPrev; this.phiRef = phi - z; }
    const zm = this.phiMax();
    if (Math.abs(z) > zm) { z = Math.sign(z) * zm; this.phiRef = phi - z; }
    this.zPrev = z;
    let u0;
    if (g.lei === 'lqi') { u0 = -(g.q1 * th + g.q2 * thd + g.q3 * om + g.q4 * z); this.ref = -g.q4 * z / g.q1; }
    else {
      this.ref = clamp(-(g.kw * om + g.kwi * z), -g.trim_max, g.trim_max);
      const e = th - this.ref;
      if (!this.intSat) this.iE = clamp(this.iE + e * g.ts, -g.pid_i_max, g.pid_i_max);
      u0 = g.kp * e + g.ki * this.iE + g.kd * thd;
    }
    const bemf = g.ke * om; let u = clamp(u0, bemf - g.R * g.i_max, bemf + g.R * g.i_max);
    const um = g.u_frac * vbus; u = clamp(u, -um, um);
    this.intSat = Math.abs(u) >= 0.9 * um;
    return u;
  }
  wheelSpeed(count) {
    const g = this.g; let w = 0;
    this.now++;
    if (count !== this.cntPrev) { this.cntPrev = count; this.evT.push(this.now); this.evC.push(count); if (this.evT.length > N_EVENTS) { this.evT.shift(); this.evC.shift(); } }
    const n = this.evT.length;
    if (n >= 2) {
      const tNew = this.evT[n - 1]; let j = 1;
      while (j + 1 <= n - 1) { if (tNew - this.evT[n - 1 - j] >= BASE_MIN) break; if (tNew - this.evT[n - 2 - j] > BASE_MAX) break; j++; }
      w = (this.evC[n - 1] - this.evC[n - 1 - j]) * g.rad_por_contagem / ((tNew - this.evT[n - 1 - j]) * g.ts);
      const stale = this.now - tNew;
      if (stale > 0) { const cap = g.rad_por_contagem / (stale * g.ts); w = clamp(w, -cap, cap); }
    }
    this.wRaw = w; this.omega += g.alfa_w * (w - this.omega);
    return this.omega;
  }
  runningFaults(inp) {
    const fw = this.fw;
    if (inp.vbus > fw.vbus_max) { this.fail(5); return true; }
    this.nVlow = inp.vbus < fw.vbus_min ? this.nVlow + 1 : 0;
    if (this.nVlow > this.ticks(fw.T_VBUS_LOW)) { this.fail(4); return true; }
    this.nOver = Math.abs(this.omega) > this.g.w_max ? this.nOver + 1 : 0;
    if (this.nOver > this.ticks(fw.T_OVERSPEED)) { this.fail(2); return true; }
    return false;
  }
  step(inp) {
    const g = this.g, fw = this.fw;
    let u = 0, duty = 0, enable = false, brake = false;
    const gyro = inp.gyro - this.bias;
    if (inp.imu_ok) {
      const pred = this.theta + gyro * g.ts;
      this.theta = wrapPi(pred + (1 - g.alfa_cf) * wrapPi(inp.theta_acc - pred));
      this.thetaDot = gyro; this.nImuMiss = 0;
    } else this.nImuMiss++;
    this.wheelSpeed(inp.enc_count);
    this.tState++;
    switch (this.state) {
      case 'PARADO':
        if (inp.imu_ok && this.tState < 3) this.theta = inp.theta_acc;
        if (inp.button) {
          if (this.nImuMiss > 0) this.fail(3); else if (inp.vbus < fw.vbus_min) this.fail(4); else this.enter('CALIBRA');
        } else if (inp.manual_req) {
          if (inp.vbus < fw.vbus_min) this.fail(4);
          else { this.manualDuty = clamp(inp.manual_duty, -fw.manual_duty_max, fw.manual_duty_max); this.enter('MANUAL'); }
        }
        break;
      case 'CALIBRA':
        if (inp.button || inp.stop) { this.enter('PARADO'); break; }
        if (!inp.imu_ok) { if (this.nImuMiss > this.ticks(fw.T_IMU_MISS)) this.fail(3); break; }
        if (this.nCalib === 0) this.cMin = this.cMax = inp.gyro;
        this.cSum += inp.gyro; this.cMin = Math.min(this.cMin, inp.gyro); this.cMax = Math.max(this.cMax, inp.gyro); this.nCalib++;
        if (this.cMax - this.cMin > fw.CALIB_MOTION_MAX) { this.nCalib = 0; this.cSum = 0; }
        else if (this.nCalib >= this.ticks(fw.T_CALIB)) { this.bias = this.cSum / this.nCalib; this.theta = inp.theta_acc; this.enter('ARMADO'); }
        break;
      case 'ARMADO':
        if (inp.button || inp.stop) { this.enter('PARADO'); break; }
        if (this.nImuMiss > this.ticks(fw.T_IMU_MISS)) { this.fail(3); break; }
        if (Math.abs(this.theta - this.trim) < fw.theta_engate * DEG && Math.abs(this.thetaDot) < fw.thetadot_engate) {
          if (++this.nEngage >= this.ticks(fw.T_ENGAGE)) this.enter('EQUILIBRA');
        } else this.nEngage = 0;
        break;
      case 'EQUILIBRA': {
        if (inp.button || inp.stop) { this.enter('PARADO'); break; }
        if (this.nImuMiss > this.ticks(fw.T_IMU_MISS)) { this.fail(3); break; }
        if (Math.abs(this.theta - this.trim) > fw.theta_corte * DEG) { this.fail(1); break; }
        if (this.runningFaults(inp)) break;
        u = g.lei === 'lqr' ? this.lqrLaw(this.theta - this.trim, this.thetaDot, this.omega, inp.vbus)
          : this.balanceLaw(this.theta, this.thetaDot, this.omega, inp.enc_count * g.rad_por_contagem, inp.vbus);
        duty = u / inp.vbus; enable = true;
        const sat = Math.abs(u) >= 0.9 * g.u_frac * inp.vbus;
        const iModel = (u - g.ke * this.omega) / g.R;
        this.nSat = Math.abs(iModel) > 0.97 * g.i_max ? this.nSat + 1 : 0;
        if (this.nSat > this.ticks(fw.T_STALL)) { this.fail(6); break; }
        if (!sat && g.lei === 'lqr') this.trim = clamp(this.trim + g.trim_ganho * this.omega * g.ts, -g.trim_max, g.trim_max);
        break;
      }
      case 'MANUAL':
        if (inp.button || inp.stop || this.tState > this.ticks(fw.T_MANUAL)) { this.enter('PARADO'); break; }
        if (this.runningFaults(inp)) break;
        if (inp.manual_req) this.manualDuty = clamp(inp.manual_duty, -fw.manual_duty_max, fw.manual_duty_max);
        duty = this.manualDuty; u = duty * inp.vbus; enable = true;
        break;
      default:
        if (inp.button || inp.stop) this.enter('PARADO');
    }
    if (this.state === 'FALHA') { u = duty = 0; brake = Math.abs(this.omega) > fw.W_STOPPED; enable = brake; }
    return { u, duty: clamp(duty, -g.u_frac, g.u_frac), enable, brake, ref: g.lei === 'lqr' ? this.trim : this.ref };
  }
}

/* ===================== bancada: planta + sensores + firmware ===================== */
let seed = 1;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => { let u = 0, v = 0; while (u === 0) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

export class Bancada {
  constructor(D, opts = {}) {
    this.D = D;
    this.B = opts.brutos || brutos(D);
    this.sens = { ruido_giro: D.sensores.ruido_giro * DEG, ruido_acel: D.sensores.ruido_acel * DEG, vies_giro: D.sensores.vies_giro * DEG, atraso_imu: D.sensores.atraso_imu, atraso_controle: D.sensores.atraso_controle };
    this.batente = D.firmware.theta_batente * DEG;
    this.realista = true; this.vies = 0; this.vbusSet = D.pendulo.v_bus; this.imuFalha = false; this.fonteFora = false;
    this.ganhos = { ...D.ganhos };
    this.configurar(opts.variacao || {});
    this.reiniciar(opts.theta0 ?? this.batente * 0.92);
  }
  configurar(fatores) { this.fatores = fatores; this.K = derivar(variar(this.B, fatores)); }
  reiniciar(theta0) {
    seed = 7;
    const lei = this.fw ? this.fw.g.lei : 'lqr';
    this.x = [theta0, 0, 0, 0]; this.phi = 0; this.t = 0;
    this.fw = new Firmware({ ...this.ganhos, lei, w_max: this.D.pendulo.w_max }, this.D.firmware);
    this.filaImu = Array(this.sens.atraso_imu + 1).fill([theta0, 0]);
    this.filaOut = Array(this.sens.atraso_controle + 1).fill({ duty: 0, enable: false, brake: false, u: 0 });
    this.mao = null; this.ev = { button: false, stop: false, manual_req: false, manual_duty: 0 };
    this.log = []; this.seq = 0; this.ultimoEstado = 'PARADO'; this.ultimaFalha = 0;
    this.max = { rpm: 0, i: 0, th: 0 }; this.out = { u: 0, duty: 0, enable: false, brake: false, ref: 0 }; this.i = 0; this.Vm = 0;
  }
  soltar(theta0) { this.reiniciar(theta0); this.fw.forceBalance(theta0 + (this.realista ? this.vies : 0)); this.filaImu = this.filaImu.map(() => [theta0 + this.vies, 0]); this.registrar(`solto a ${(theta0 / DEG).toFixed(1).replace('.', ',')}° já em EQUILIBRA`); }
  registrar(msg, tipo = '') { this.log.push({ t: this.t, msg, tipo, n: ++this.seq }); if (this.log.length > 100) this.log.shift(); }
  vbus() { return this.fonteFora ? 0.4 : this.vbusSet; }
  levarVertical(dur = 0.7) { this.mao = { de: this.x[0], t0: this.t, dur, segura: 0.35 }; }
  derivadas(x, V, hold, ligado) {
    const K = this.K, [th, thd, om, i] = x;
    const iEf = ligado ? i : 0;
    const tau = K.kt * iEf - (K.tau_c * Math.tanh(om / 1.0) + K.b * om);
    let thdd = hold ? 0 : (K.Mgl * Math.sin(th) - K.bp * thd - tau) / K.J;
    // apoiado no batente e empurrado contra ele: a almofada segura o braço (sem isso a roda
    // "herdaria" a aceleração do braço e giraria sozinha com o motor desligado)
    const apoiado = !hold && Math.abs(th) >= this.batente && thdd * th > 0 && thd * th >= 0;
    if (apoiado) thdd = 0;
    const di = ligado ? (V - K.R * i - K.ke * om) / K.L : 0;
    return [hold || apoiado ? 0 : thd, thdd, tau / K.Iw - thdd, di];
  }
  passo() {   // 1 período do firmware (1 ms)
    const K = this.K, ts = K.ts, vb = this.vbus();
    // mão: leva o braço até 1° da vertical com perfil suave e segura parado até o controle assumir
    let hold = false;
    if (this.mao) {
      const m = this.mao, k = (this.t - m.t0) / m.dur;
      if (k < 1) { const s = 0.5 - 0.5 * Math.cos(Math.PI * k), alvo = 1 * DEG * Math.sign(m.de || 1); const th = m.de + (alvo - m.de) * s; this.x[1] = (th - this.x[0]) / ts; this.x[0] = th; hold = true; }
      else if (this.fw.state !== 'EQUILIBRA' && this.t - m.t0 < m.dur + 3) { this.x[1] = 0; hold = true; }
      else if (this.t - m.t0 < m.dur + m.segura && this.fw.state === 'EQUILIBRA') { this.x[1] = 0; hold = true; }
      else this.mao = null;
    }
    // sensores
    const s = this.sens, real = this.realista;
    this.filaImu.push([this.x[0] + this.vies + (real ? s.ruido_acel * gauss() : 0), this.x[1] + (real ? s.vies_giro + s.ruido_giro * gauss() : 0)]);
    this.filaImu.shift();
    const [thAcc, giro] = real ? this.filaImu[0] : [this.x[0] + this.vies, this.x[1]];
    const inp = { theta_acc: thAcc, gyro: giro, enc_count: Math.floor(this.phi * K.cpr / (2 * Math.PI)), vbus: vb, imu_ok: !this.imuFalha, ...this.ev };
    this.ev = { button: false, stop: false, manual_req: false, manual_duty: 0 };
    const out = this.fw.step(inp);
    this.out = out;
    this.filaOut.push(out); this.filaOut.shift();
    const o = real ? this.filaOut[0] : out;
    // ponte H: desligada = corrente zero; freio = motor em curto
    const ligado = o.enable, V = o.brake ? 0 : o.duty * vb;
    if (!ligado) this.x[3] = 0;
    this.Vm = ligado ? V : K.ke * this.x[2];
    const sub = 8, h = ts / sub;
    for (let k = 0; k < sub; k++) {
      const x = this.x, f = y => this.derivadas(y, V, hold, ligado);
      const k1 = f(x), k2 = f(x.map((v, j) => v + 0.5 * h * k1[j])), k3 = f(x.map((v, j) => v + 0.5 * h * k2[j])), k4 = f(x.map((v, j) => v + h * k3[j]));
      const xn = x.map((v, j) => v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
      this.phi += 0.5 * (x[2] + xn[2]) * h;
      this.x = xn;
      // batentes com almofada de TPU: o braço para em ±25° e devolve pouco da velocidade
      if (Math.abs(this.x[0]) > this.batente) { this.x[0] = Math.sign(this.x[0]) * this.batente; if (this.x[1] * Math.sign(this.x[0]) > 0) this.x[1] = -0.15 * this.x[1]; if (Math.abs(this.x[1]) < 0.05) this.x[1] = 0; }
    }
    this.t += ts;
    this.i = ligado ? this.x[3] : 0;
    this.max.rpm = Math.max(this.max.rpm, Math.abs(this.x[2]) * RPM); this.max.i = Math.max(this.max.i, Math.abs(this.i));
    if (this.fw.state !== this.ultimoEstado || this.fw.fault !== this.ultimaFalha) {
      const st = this.fw.state;
      this.registrar(st === 'FALHA' ? `FALHA ${this.fw.fault}: ${FALHAS[this.fw.fault]}` : `estado ${st}`, st === 'FALHA' ? 'bang' : st === 'EQUILIBRA' ? 'ok' : '');
      this.ultimoEstado = st; this.ultimaFalha = this.fw.fault;
    }
  }
}

/* ===================== ensaio offline (simulacao.py: simular) ===================== */
// Solta em EQUILIBRA a theta0 e roda T segundos. Retorna curvas amostradas a cada `passo` ms.
export function ensaio(D, { lei = 'lqr', theta0 = 5 * DEG, T = 5, vies = 0, petelecos = [], variacao = {}, ganhos = null, brutos: bb = null, realista = true, passo = 10 } = {}) {
  const b = new Bancada(D, { variacao, theta0, brutos: bb });
  if (ganhos) b.ganhos = { ...b.ganhos, ...ganhos };
  b.realista = realista; b.vies = vies;
  b.fw = null; b.reiniciar(theta0); b.fw.g.lei = lei; b.soltar(theta0);
  const pt = [...petelecos].sort((a, c) => a[0] - c[0]);
  const out = { t: [], th: [], rpm: [], u: [], i: [], ref: [], caiu: false, estado: '' };
  const n = Math.round(T / b.K.ts);
  for (let k = 0; k < n; k++) {
    while (pt.length && pt[0][0] <= b.t) b.x[1] += pt.shift()[1];
    b.passo();
    if (k % passo === 0) { out.t.push(b.t); out.th.push(b.x[0] / DEG); out.rpm.push(b.x[2] * RPM); out.u.push(b.out.u); out.i.push(b.i); out.ref.push(b.out.ref / DEG); }
    if (Math.abs(b.x[0]) >= b.batente - 1e-6) out.caiu = true;
  }
  out.estado = b.fw.state; out.falha = b.fw.fault; out.maxRpm = b.max.rpm; out.maxI = b.max.i;
  return out;
}
