// Chicotes elétricos estáticos e flexíveis (dinâmicos no pivô) do RWP.
// Cores fiéis ao guia da parte elétrica (parte_eletrica.html / ligacoes.md):
//   14 AWG potência: vermelho (#c81e1e) e preto (#1b1d22)
//   3V3: magenta (#d6119a) · GND: preto (#1b1d22) · A4/12V: marrom (#8d5524)
//   RPWM (PB0): azul (#1565c0) · LPWM (PB1): azul-claro (#3fa2f0) · EN (PB10): azul-marinho (#0d2b6b)
//   SCL (PB6): verde (#2e7d32) · SDA (PB7): verde-claro (#8bbf4a)
//   Sensor A (PA15): roxo (#7b1fa2) · Sensor B (PB3): lilás (#c06bd0)
import * as THREE from 'three';

function wireMat(color, rough = 0.48) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.04 });
}

function makeStaticTube(pts, radius, mat, segs = 36, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p))));
  const geo = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Fio tubular com atualização in-place (zero alocação por quadro) para os chicotes que dobram no pivô
class DynamicWire {
  constructor(numPts, radius, mat, { segs = 28, radial = 6, twist = 0, twistPhase = 0, twistAmp = 0 } = {}) {
    this.segs = segs;
    this.radial = radial;
    this.radius = radius;
    this.twist = twist;
    this.twistPhase = twistPhase;
    this.twistAmp = twistAmp;
    this.ctrl = Array.from({ length: numPts }, () => new THREE.Vector3());
    this.curve = new THREE.CatmullRomCurve3(this.ctrl);

    const vertsPerRing = radial + 1;
    const totalVerts = (segs + 1) * vertsPerRing;
    this.posAttr = new THREE.BufferAttribute(new Float32Array(totalVerts * 3), 3);
    this.normAttr = new THREE.BufferAttribute(new Float32Array(totalVerts * 3), 3);

    const indices = [];
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * vertsPerRing + j;
        const b = (i + 1) * vertsPerRing + j;
        const c = (i + 1) * vertsPerRing + (j + 1);
        const d = i * vertsPerRing + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('normal', this.normAttr);
    geo.setIndex(indices);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    // Vetores temporários reutilizados (zero GC)
    this._p = new THREE.Vector3();
    this._t = new THREE.Vector3();
    this._n = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._alt = new THREE.Vector3(1, 0, 0);
    this._cos = Array.from({ length: vertsPerRing }, (_, j) => Math.cos((j / radial) * Math.PI * 2));
    this._sin = Array.from({ length: vertsPerRing }, (_, j) => Math.sin((j / radial) * Math.PI * 2));
  }

  update() {
    const { segs, radial, radius, posAttr, normAttr, curve } = this;
    const pos = posAttr.array;
    const norm = normAttr.array;
    const vertsPerRing = radial + 1;
    const p = this._p, t = this._t, n = this._n, b = this._b;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      curve.getPoint(u, p);
      curve.getTangent(u, t).normalize();

      // Referencial estável (evita flip de Frenet)
      const ref = Math.abs(t.y) < 0.9 ? this._up : this._alt;
      b.crossVectors(t, ref).normalize();
      n.crossVectors(b, t).normalize();

      // Par trançado (para os fios 14 AWG do motor: ~1 volta a cada 2 cm)
      if (this.twistAmp > 0) {
        // Reduz a amplitude nas pontas para encaixar exatamente nos terminais
        const env = Math.sin(Math.min(1, u * 5) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - u) * 5) * Math.PI * 0.5);
        const ang = u * this.twist + this.twistPhase;
        p.addScaledVector(n, Math.cos(ang) * this.twistAmp * env);
        p.addScaledVector(b, Math.sin(ang) * this.twistAmp * env);
      }

      for (let j = 0; j <= radial; j++) {
        const ca = this._cos[j], sa = this._sin[j];
        const nx = n.x * ca + b.x * sa;
        const ny = n.y * ca + b.y * sa;
        const nz = n.z * ca + b.z * sa;
        const idx = (i * vertsPerRing + j) * 3;
        pos[idx] = p.x + nx * radius;
        pos[idx + 1] = p.y + ny * radius;
        pos[idx + 2] = p.z + nz * radius;
        norm[idx] = nx;
        norm[idx + 1] = ny;
        norm[idx + 2] = nz;
      }
    }
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  }
}

// Rotaciona ponto local do braço por theta ao redor do eixo Y (pivô)
function rotArm(v, cosT, sinT, out) {
  out.set(v.x * cosT + v.z * sinT, v.y, -v.x * sinT + v.z * cosT);
  return out;
}

export function buildWiringHarnesses(M, ports) {
  const staticGroup = new THREE.Group();
  const dynamicGroup = new THREE.Group();

  const zb = (M.z_base ?? -50) + (M.bandeja_altura ?? 8) + 3; // -39
  const yb = M.y_bandeja ?? -103;
  const zMesa = (M.z_base ?? -50) - 6; // -56

  const mRed14 = wireMat('#cc2222', 0.42);
  const mBlk14 = wireMat('#1b1d22', 0.46);
  const m3v3 = wireMat('#d6119a', 0.45);
  const mGnd = wireMat('#20232a', 0.50);
  const mA4 = wireMat('#8d5524', 0.46);
  const mRpb0 = wireMat('#1565c0', 0.45);
  const mLpb1 = wireMat('#3fa2f0', 0.45);
  const mEn = wireMat('#0d2b6b', 0.45);
  const mScl = wireMat('#2e7d32', 0.45);
  const mSda = wireMat('#8bbf4a', 0.45);
  const mEncA = wireMat('#7b1fa2', 0.45);
  const mEncB = wireMat('#c06bd0', 0.45);
  const mUsb = wireMat('#1a1c20', 0.55);
  const mZip = wireMat('#16181c', 0.52);

  // ---------------- 1. CHICOTES ESTÁTICOS DE POTÊNCIA (14 AWG) ----------------
  // Fonte 12 V (+V) → capacitores 4700 µF → borne B+ do IBT-2
  staticGroup.add(makeStaticTube([
    ports.psu.vPos,
    [ports.psu.vPos.x + 26, ports.psu.vPos.y + 8, zMesa + 16],
    [-86, yb + 30, zb + 10],
    [-64, yb + 34, zb + 14],
    ports.ibt.bPos.clone().add(new THREE.Vector3(0, 7, 0)),
    ports.ibt.bPos,
  ], 1.55, mRed14, 40));
  // Derivação B+ do IBT-2 até os 2×4700 µF (≤ 5 cm dos bornes!)
  staticGroup.add(makeStaticTube([
    ports.ibt.bPos,
    ports.ibt.bPos.clone().add(new THREE.Vector3(4, 10, 0)),
    [-14, yb + 24, zb + 12],
    ports.bus.busPosIn,
    ports.bus.busPosOut,
  ], 1.55, mRed14, 34));

  // Fonte 12 V (−V) → borne B− do IBT-2 (ponto de terra estrela) → 2×4700 µF
  staticGroup.add(makeStaticTube([
    ports.psu.vNeg,
    [ports.psu.vNeg.x + 28, ports.psu.vNeg.y + 4, zMesa + 11],
    [-86, yb + 24, zb + 6],
    [-58, yb + 28, zb + 10],
    ports.ibt.bNeg.clone().add(new THREE.Vector3(0, 8, -2)),
    ports.ibt.bNeg,
  ], 1.55, mBlk14, 40));
  staticGroup.add(makeStaticTube([
    ports.ibt.bNeg,
    ports.ibt.bNeg.clone().add(new THREE.Vector3(4, 9, -2)),
    [-14, yb + 18, zb + 6],
    ports.bus.busNegIn,
    ports.bus.busNegOut,
  ], 1.55, mBlk14, 34));

  // Fio de medida T22 (marrom, 22 AWG): sai do R1 10 kΩ nos capacitores → nó A4 da protoboard
  staticGroup.add(makeStaticTube([
    ports.bus.r1Out,
    [10, yb - 36, zb + 4],
    [6, yb - 52, zMesa + 14],
    [ports.bb.nodeA4.x, ports.bb.nodeA4.y + 12, ports.bb.nodeA4.z + 6],
    ports.bb.nodeA4,
  ], 0.65, mA4, 30));

  // ---------------- 2. CHICOTE DE SINAIS DO IBT-2 ↔ PROTOBOARD (T17–T21) ----------------
  const ibtPairs = [
    [ports.ibt.rpwm, ports.bb.rpwm, mRpb0, 0],
    [ports.ibt.lpwm, ports.bb.lpwm, mLpb1, 2.2],
    [ports.ibt.en, ports.bb.en, mEn, 4.4],
    [ports.ibt.vcc, ports.bb.ibtVcc, m3v3, 6.6],
    [ports.ibt.gnd, ports.bb.ibtGnd, mGnd, 8.8],
  ];
  for (const [p0, p1, mat, off] of ibtPairs) {
    staticGroup.add(makeStaticTube([
      p0,
      [p0.x, p0.y - 6, p0.z + 5],
      [-20 + off * 2.2, yb - 38 - off * 0.4, zb + 4],
      [p1.x - 10, p1.y + 10, p1.z + 10],
      [p1.x, p1.y, p1.z + 4],
      p1,
    ], 0.62, mat, 32));
  }

  // ---------------- 3. CABO USB-C (BLACK PILL → NOTEBOOK) E CABO AC DA FONTE ----------------
  staticGroup.add(makeStaticTube([
    ports.bp.usbPort,
    [ports.bp.usbPort.x + 28, ports.bp.usbPort.y, ports.bp.usbPort.z - 2],
    [ports.bp.usbPort.x + 74, ports.bp.usbPort.y - 16, zMesa + 4],
    [ports.bp.usbPort.x + 135, ports.bp.usbPort.y - 42, zMesa + 3.5],
  ], 1.85, mUsb, 32, 10));

  // Cabo de força AC da fonte saindo para a esquerda-trás
  staticGroup.add(makeStaticTube([
    ports.psu.acIn,
    [ports.psu.acIn.x - 24, ports.psu.acIn.y + 12, zMesa + 8],
    [ports.psu.acIn.x - 58, ports.psu.acIn.y - 24, zMesa + 4],
    [ports.psu.acIn.x - 86, ports.psu.acIn.y - 95, zMesa + 3.5],
  ], 2.9, mUsb, 30, 10));

  // ---------------- 4. CHICOTES DINÂMICOS NO PIVÔ (DOBRAM COM THETA!) ----------------
  // 4a. Par trançado 14 AWG do Motor 775 → IBT-2 M+/M−
  const motorRed = new DynamicWire(7, 1.45, mRed14, { segs: 36, radial: 7, twist: Math.PI * 16, twistPhase: 0, twistAmp: 1.35 });
  const motorBlk = new DynamicWire(7, 1.45, mBlk14, { segs: 36, radial: 7, twist: Math.PI * 16, twistPhase: Math.PI, twistAmp: 1.35 });
  dynamicGroup.add(motorRed.mesh, motorBlk.mesh);

  // 4b. Chicote 4 fios do MPU6050 (VCC, GND, SCL, SDA) → Protoboard
  const mpuWires = [
    { key: 'vcc', dest: ports.bb.mod3v3, wire: new DynamicWire(6, 0.58, m3v3, { segs: 26 }), ox: -1.5 },
    { key: 'gnd', dest: ports.bb.modGnd, wire: new DynamicWire(6, 0.58, mGnd, { segs: 26 }), ox: -0.5 },
    { key: 'scl', dest: ports.bb.scl, wire: new DynamicWire(6, 0.58, mScl, { segs: 26 }), ox: 0.5 },
    { key: 'sda', dest: ports.bb.sda, wire: new DynamicWire(6, 0.58, mSda, { segs: 26 }), ox: 1.5 },
  ];
  mpuWires.forEach(w => dynamicGroup.add(w.wire.mesh));

  // 4c. Chicotes dos 2 sensores ópticos LM393 (sinais D0 A/B + alimentação) → Protoboard
  const sensWires = [
    { idx: 1, key: 'd0', dest: ports.bb.encA, wire: new DynamicWire(6, 0.55, mEncA, { segs: 26 }) },
    { idx: 1, key: 'vcc', dest: ports.bb.mod3v3, wire: new DynamicWire(6, 0.52, m3v3, { segs: 26 }) },
    { idx: 0, key: 'd0', dest: ports.bb.encB, wire: new DynamicWire(6, 0.55, mEncB, { segs: 26 }) },
    { idx: 0, key: 'gnd', dest: ports.bb.modGnd, wire: new DynamicWire(6, 0.52, mGnd, { segs: 26 }) },
  ];
  sensWires.forEach(w => dynamicGroup.add(w.wire.mesh));

  // Pontos de guia fixos no braço (para o chicote descer rente ao braço antes do laço no pivô)
  const armMotorMid = new THREE.Vector3(-18, -44, 52);
  const armMotorLow = new THREE.Vector3(-22, -32, 8);
  const armMpuMid = new THREE.Vector3(14, -22, 22);
  const armSensA = new THREE.Vector3(24, -10, 12);
  const armSensB = new THREE.Vector3(-22, -14, 12);
  const tmp = new THREE.Vector3();

  // Abraçadeiras plásticas nos chicotes na bandeja
  const zipGeo = new THREE.TorusGeometry(3.2, 0.55, 6, 16);
  for (const [zx, zy, zz] of [[-24, yb + 34, zb + 6], [10, yb - 42, zb + 2]]) {
    const z = new THREE.Mesh(zipGeo, mZip);
    z.position.set(zx, zy, zz);
    staticGroup.add(z);
  }

  function updatePose(theta) {
    const c = Math.cos(theta), s = Math.sin(theta);

    // 1. Par trançado do motor 775 (entra pelos bornes M+ / M− do IBT-2 passando pelo laço no pivô)
    rotArm(ports.motor.motorPos, c, s, motorRed.ctrl[0]);
    rotArm(ports.motor.motorNeg, c, s, motorBlk.ctrl[0]);

    rotArm(new THREE.Vector3(2, -74, 72), c, s, tmp);
    motorRed.ctrl[1].copy(tmp); motorBlk.ctrl[1].copy(tmp);

    rotArm(armMotorMid, c, s, tmp);
    motorRed.ctrl[2].copy(tmp); motorBlk.ctrl[2].copy(tmp);

    rotArm(armMotorLow, c, s, tmp);
    motorRed.ctrl[3].copy(tmp); motorBlk.ctrl[3].copy(tmp);

    // Laço folgado atrás do mancal de trás → entra no IBT-2 M+/M−
    motorRed.ctrl[4].set(-30 - theta * 14, -64, -18);
    motorBlk.ctrl[4].set(-30 - theta * 14, -64, -18);

    motorRed.ctrl[5].set(ports.ibt.mPos.x, ports.ibt.mPos.y + 10, ports.ibt.mPos.z + 4);
    motorBlk.ctrl[5].set(ports.ibt.mNeg.x, ports.ibt.mNeg.y + 10, ports.ibt.mNeg.z + 4);

    motorRed.ctrl[6].copy(ports.ibt.mPos);
    motorBlk.ctrl[6].copy(ports.ibt.mNeg);

    motorRed.update();
    motorBlk.update();

    // 2. Chicote do MPU6050 (desce pelo lado oposto ao do motor para reduzir ruído I2C!)
    for (const item of mpuWires) {
      const w = item.wire;
      rotArm(ports.mpu[item.key], c, s, w.ctrl[0]);
      rotArm(armMpuMid, c, s, w.ctrl[1]);
      w.ctrl[1].x += item.ox;
      w.ctrl[2].set(22 + item.ox + theta * 10, -64, -18);
      w.ctrl[3].set(20 + item.ox, yb - 24, zb + 6);
      w.ctrl[4].set(item.dest.x, item.dest.y + 12, item.dest.z + 10);
      w.ctrl[5].copy(item.dest);
      w.update();
    }

    // 3. Chicotes dos 2 sensores ópticos (contornam o braço por baixo da prateleira até o pivô)
    for (const item of sensWires) {
      const w = item.wire;
      const pStart = ports.sensors[item.idx][item.key];
      const side = ports.sensors[item.idx].side;
      rotArm(pStart, c, s, w.ctrl[0]);
      rotArm(new THREE.Vector3(side * 38, 2, 18), c, s, w.ctrl[1]);
      rotArm(side > 0 ? armSensA : armSensB, c, s, w.ctrl[2]);
      w.ctrl[3].set(side * 28 + theta * 8, -66, -24);
      w.ctrl[4].set(item.dest.x, item.dest.y + 14, item.dest.z + 12);
      w.ctrl[5].copy(item.dest);
      w.update();
    }
  }

  updatePose(0);

  return { staticGroup, dynamicGroup, updatePose };
}
