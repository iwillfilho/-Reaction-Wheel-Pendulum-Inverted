// Fontes de dados da bancada ao vivo. As duas falam o mesmo "idioma" do firmware:
//   SerialLink: a Black Pill pela porta serial virtual do USB-C (Web Serial, Chrome e Edge);
//   SimLink:    o simulador do site (planta + sensores + firmware a 1 kHz), que escreve as mesmas linhas.
// Telemetria (a cada 5 ms):
//   D,t_ms,estado,falha,theta[mgrau],vel[mgrau/s],roda[0,1 rpm],u[mV],vbus[mV],trim[mgrau],encoder
// e mensagens começando com '#', como as de cfg e diag.
import { Bancada, ESTADOS, DEG, RPM } from './sim-core.js';

export const USB_ID = { usbVendorId: 0x0483, usbProductId: 0x5740 };
export const FALHAS_FW = ['nenhuma', 'inclinacao', 'rotacao da roda', 'MPU6050', 'sem tensao', 'sobretensao', 'motor travado'];

/* ---------------- leitura das linhas ---------------- */

export function parseLinha(l) {
  if (l.startsWith('D,')) {
    const p = l.split(',');
    if (p.length !== 11) return null;
    const n = p.slice(1).map(Number);
    if (n.some(v => !Number.isFinite(v))) return null;
    return {
      tipo: 'D', t: n[0], estado: ESTADOS[n[1]] || '?', falha: n[2],
      theta: n[3] / 1000, vel: n[4] / 1000, rpm: n[5] / 10, u: n[6] / 1000, vbus: n[7] / 1000, trim: n[8] / 1000, enc: n[9],
    };
  }
  return { tipo: 'msg', texto: l };
}

// Junta em `info` o que as mensagens de cfg, diag e dos comandos dizem sobre a placa.
export function lerInfo(texto, info) {
  let m;
  if ((m = texto.match(/relogio: (.+?)\s+MPU6050 WHO_AM_I=0x([0-9a-f]+) erros_i2c=(\d+)/i))) {
    const agora = performance.now();
    if (info.diag) info.diagAnt = info.diag;
    info.diag = { t: agora, cristal: /25 MHz/.test(m[1]), whoami: parseInt(m[2], 16), erros: +m[3] };
  }
  if ((m = texto.match(/K1=(\S+) K2=(\S+) K3=(\S+)/))) info.K = [m[1], m[2], m[3]].map(Number);
  if ((m = texto.match(/lei do equilibrio: (LQR|LQI|PID)/i))) info.lei = m[1].toLowerCase();
  if ((m = texto.match(/sinais: motor=(-?1) enc=(-?1) giro=(-?1) ang=(-?1)/))) info.sinais = { motor: +m[1], enc: +m[2], giro: +m[3], ang: +m[4] };
  if (/sentido contrario/.test(texto)) info.encInvertido = true;
}

/* ---------------- Black Pill pelo USB-C ---------------- */

const ehPlaca = p => { const i = p.getInfo(); return i.usbVendorId === USB_ID.usbVendorId && i.usbProductId === USB_ID.usbProductId; };

export class SerialLink {
  // h: { linha(texto), status(estado, detalhe) }  estados: conectando · conectado · desconectado · perdida · erro
  constructor(h) { this.h = h; this.port = null; this.writer = null; this.reader = null; this.fechando = false; this.laco = null; }
  static get suportado() { return typeof navigator !== 'undefined' && 'serial' in navigator; }
  get conectado() { return !!this.writer; }

  async escolher() {                       // abre o seletor do navegador (precisa de um clique)
    const port = await navigator.serial.requestPort({ filters: [USB_ID] });
    await this.abrir(port);
  }
  async reconectar() {                     // portas já autorizadas antes: conecta sem perguntar
    const p = (await navigator.serial.getPorts()).find(ehPlaca);
    if (p && !this.conectado) await this.abrir(p);
    return !!p;
  }
  async abrir(port) {
    if (this.port) await this.fechar();
    this.h.status('conectando');
    try {
      await port.open({ baudRate: 460800 });
    } catch (e) {
      this.h.status('erro', e.message); return;
    }
    this.port = port; this.writer = port.writable.getWriter(); this.fechando = false;
    this.h.status('conectado');
    this.laco = this.ler();
  }
  async ler() {
    const dec = new TextDecoder(); let buf = '';
    while (this.port && this.port.readable && !this.fechando) {
      this.reader = this.port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const l = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1);
            if (l) this.h.linha(l);
          }
          if (buf.length > 4096) buf = '';
        }
      } catch {
        break;                             // cabo puxado ou placa reiniciou
      } finally {
        try { this.reader.releaseLock(); } catch { /* já liberado */ }
        this.reader = null;
      }
    }
    if (!this.fechando) await this.limpar('perdida');
  }
  enviar(cmd) {
    if (!this.writer) return false;
    this.writer.write(new TextEncoder().encode(cmd + '\r\n')).catch(() => {});
    return true;
  }
  async fechar() {
    if (!this.port) return;
    this.fechando = true;
    try { await this.reader?.cancel(); } catch { /* nada a cancelar */ }
    await this.laco;
    await this.limpar('desconectado');
  }
  async limpar(estado) {
    try { this.writer?.releaseLock(); } catch { /* ok */ }
    try { await this.port?.close(); } catch { /* já fechada */ }
    this.port = null; this.writer = null;
    this.h.status(estado);
  }
}

/* ---------------- simulador ---------------- */

const f3 = v => v.toFixed(3);

export class SimLink {
  constructor(D, h) {
    this.D = D; this.h = h; this.B = new Bancada(D);
    this.acc = 0; this.ms = 0; this.ultimo = 'PARADO'; this.errosI2c = 0; this.auto = null;
  }
  get conectado() { return true; }
  async fechar() { this.h.status('desconectado'); }

  avancar(dt) {                            // tempo real: 1 passo de 1 ms do firmware por ms de relógio
    this.acc += Math.min(0.05, dt); let n = 0;
    while (this.acc >= 0.001 && n < 120) {
      this.passoAuto(); this.B.passo(); this.acc -= 0.001; n++; this.ms++;
      if (this.B.imuFalha) this.errosI2c++;
      if (this.ms % 5 === 0) this.emitir();
    }
    if (n >= 120) this.acc = 0;
  }
  emitir() {
    const B = this.B, fw = B.fw;
    if (fw.state !== this.ultimo) {
      this.h.linha(`# estado: ${fw.state}${fw.state === 'FALHA' ? ' - ' + FALHAS_FW[fw.fault] : ''}`);
      this.ultimo = fw.state;
    }
    const u = B.out.enable && !B.out.brake ? B.out.duty * B.vbus() : 0;
    const enc = Math.floor(B.phi * B.K.cpr / (2 * Math.PI));
    this.h.linha(`D,${this.ms},${ESTADOS.indexOf(fw.state)},${fw.fault},${Math.round(fw.theta / DEG * 1000)},${Math.round(fw.thetaDot / DEG * 1000)},` +
      `${Math.round(fw.omega * RPM * 10)},${Math.round(u * 1000)},${Math.round(B.vbus() * 1000)},${Math.round(fw.trim / DEG * 1000)},${enc}`);
  }
  enviar(raw) {
    const B = this.B, fw = B.fw, out = l => this.h.linha(l);
    const [cmd, arg] = raw.trim().toLowerCase().split(/\s+/);
    if (!cmd) return true;
    if (cmd === 'a' || cmd === 'arm') B.ev.button = true;
    else if (cmd === 's' || cmd === 'stop') { B.ev.stop = true; this.auto = null; }
    else if (cmd === 'm' && arg !== undefined) {
      const v = parseFloat(arg.replace(',', '.'));
      if (Number.isFinite(v)) { B.ev.manual_req = true; B.ev.manual_duty = Math.max(-45, Math.min(45, v)) / 100; }
    } else if (cmd === 'lei') {
      if (!['lqr', 'lqi', 'pid'].includes(arg)) out('# use: lei lqr|lqi|pid');
      else if (!fw.setLaw(arg)) out('# a lei so muda fora de EQUILIBRA (mande s antes)');
      else out(`# lei do equilibrio: ${arg.toUpperCase()}`);
    } else if (cmd === 'cfg') {
      const g = fw.g;
      out(`# K1=${f3(g.k1)} K2=${f3(g.k2)} K3=${f3(g.k3)} imax=${f3(g.i_max)} A`);
      out(`# trim=${f3(fw.trim / DEG)} graus  corte=${f3(this.D.firmware.theta_corte)} graus  wmax=${f3(g.w_max)} rad/s`);
      out('# sinais: motor=1 enc=1 giro=1 ang=1  telemetria a cada 5 ms');
      out(`# lei do equilibrio: ${g.lei.toUpperCase()}`);
    } else if (cmd === 'diag') {
      const th = B.x[0], enc = Math.floor(B.phi * B.K.cpr / (2 * Math.PI));
      out(`# relogio: cristal 25 MHz  MPU6050 WHO_AM_I=0x${B.imuFalha ? '00' : '68'} erros_i2c=${this.errosI2c}  periodos_perdidos=0`);
      out(B.imuFalha ? '# acel[g]  x=0.000 y=0.000 z=0.000' : `# acel[g]  x=${f3(Math.sin(th))} y=0.000 z=${f3(Math.cos(th))}`);
      out(B.imuFalha ? '# giro[rad/s] x=0.000 y=0.000 z=0.000' : `# giro[rad/s] x=0.000 y=${f3(B.x[1])} z=0.000`);
      out(`# encoder=${enc}  vbus=${f3(B.vbus())} V  estado=${fw.state} falha=${FALHAS_FW[fw.fault]}`);
    } else if (cmd === 'i2c') {
      if (!['PARADO', 'FALHA'].includes(fw.state)) out('# so com o motor parado (mande s antes)');
      else {
        const ok = !B.imuFalha;
        out(`# i2c: linhas com pull-down interno  SCL(B6)=${+ok} SDA(B7)=${+ok}  (1 = o modulo puxa para 3,3 V)`);
        out(`# varredura normal  (SCL=B6 SDA=B7): ${ok ? '0x68  WHO_AM_I=0x68' : 'ninguem respondeu'}`);
        out('# varredura trocada (SCL=B7 SDA=B6): ninguem respondeu');
        out(`# MPU6050 no endereco 0x68: ${ok ? 'respondeu' : 'sem resposta'}`);
      }
    } else {
      ['# comandos:', '#  a            armar (igual ao botao KEY)', '#  s            parar',
        '#  m <pct>      ensaio em malha aberta, -45 a 45 % (s para parar)',
        '#  lei lqr|lqi|pid   lei do equilibrio (fora de EQUILIBRA)', '#  cfg  diag  i2c  ?'].forEach(out);
    }
    return true;
  }

  // ações que só existem no simulador (na bancada real é a mão de alguém)
  levarVertical() { this.B.levarVertical(); }
  peteleco(lado) { this.B.x[1] += 1.5 * lado; }
  batente() { this.auto = null; this.B.reiniciar(this.B.batente * 0.92 * (this.B.x[0] < 0 ? -1 : 1)); this.ultimo = 'PARADO'; }
  ligarEquilibrar() {
    if (this.B.fw.state === 'EQUILIBRA') return;
    if (this.B.fw.state !== 'PARADO') this.enviar('s');
    this.auto = { fase: 'ligar', t: this.B.t };
    if (Math.abs(this.B.x[2]) * RPM >= 30) this.h.linha('# esperando a roda parar para armar');
  }
  passoAuto() {
    const a = this.auto; if (!a) return;
    const st = this.B.fw.state;
    if (a.fase === 'ligar' && st === 'PARADO' && this.B.t - a.t > 0.05 && (Math.abs(this.B.x[2]) * RPM < 30 || this.B.t - a.t > 20)) { this.B.ev.button = true; a.fase = 'calibra'; }
    else if (a.fase === 'calibra' && st === 'ARMADO') { this.B.levarVertical(); a.fase = 'mao'; }
    else if (a.fase === 'mao' && ['EQUILIBRA', 'FALHA', 'PARADO'].includes(st)) this.auto = null;
  }
}
