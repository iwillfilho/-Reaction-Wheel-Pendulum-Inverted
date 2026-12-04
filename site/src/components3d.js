// Modelos 3D detalhados de todos os componentes comprados (mecânicos e eletrônicos) do RWP.
// Todas as dimensões seguem exatamente rwp/cad/params.scad e rwp/cad/derivados.scad (em mm).
// Referencial CAD: origem no pivô; X lateral; Y ao longo do pivô (+ roda/frente, - motor/trás); Z para cima.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createBrushedMetalTextures,
  createMotor775WrapTexture,
  createBearingShieldTexture,
  createM8HeadTexture,
  createThreadBumpTexture,
  createBlackPillTexture,
  createIBT2Texture,
  createMPU6050Texture,
  createOpticalSensorPCBTexture,
  createBreadboardTexture,
  createElectrolyticCapTexture,
  createCapTopVentTexture,
  createPSUHoneycombTexture,
} from './textures3d.js';

export function createMaterialLibrary(anisotropy = 8) {
  const brushed = createBrushedMetalTextures(anisotropy);
  const threadBump = createThreadBumpTexture(anisotropy);

  const std = (p) => new THREE.MeshStandardMaterial(p);
  const phys = (p) => new THREE.MeshPhysicalMaterial(p);

  return {
    brushed,
    steel: std({ color: '#cfd5dc', metalness: 0.92, roughness: 0.24, bumpMap: brushed.bumpMap, bumpScale: 0.12, roughnessMap: brushed.roughnessMap }),
    chrome: std({ color: '#e2e6eb', metalness: 0.97, roughness: 0.12 }),
    zincSteel: std({ color: '#bcc3cb', metalness: 0.88, roughness: 0.30, bumpMap: brushed.bumpMap, bumpScale: 0.08 }),
    zincThread: std({ color: '#aeb5be', metalness: 0.86, roughness: 0.34, bumpMap: threadBump, bumpScale: 0.45 }),
    aluminum: std({ color: '#d4dae0', metalness: 0.88, roughness: 0.28, bumpMap: brushed.bumpMap, bumpScale: 0.10 }),
    darkAlu: std({ color: '#2b3038', metalness: 0.82, roughness: 0.36 }),
    blackOxide: std({ color: '#22262c', metalness: 0.72, roughness: 0.38 }),
    brass: std({ color: '#d4a946', metalness: 0.92, roughness: 0.26 }),
    gold: std({ color: '#e6be4c', metalness: 0.96, roughness: 0.18 }),
    copper: std({ color: '#c46f38', metalness: 0.90, roughness: 0.28 }),
    solder: std({ color: '#d8dde3', metalness: 0.94, roughness: 0.16 }),
    blackPlastic: std({ color: '#1b1e23', metalness: 0.04, roughness: 0.52 }),
    mattePlastic: std({ color: '#14161a', metalness: 0.02, roughness: 0.78 }),
    nylonWhite: std({ color: '#eae8e1', metalness: 0.0, roughness: 0.48 }),
    icBlack: std({ color: '#191b20', metalness: 0.08, roughness: 0.42 }),
    greenTerm: std({ color: '#1e7a44', metalness: 0.02, roughness: 0.42 }),
    ceramicCap: phys({ color: '#d6903c', metalness: 0.0, roughness: 0.25, clearcoat: 0.65, clearcoatRoughness: 0.18 }),
    resBody: std({ color: '#d8bd8d', metalness: 0.0, roughness: 0.42 }),
    heatshrink: std({ color: '#17191d', metalness: 0.02, roughness: 0.62 }),
    pcbEdgeBlack: std({ color: '#191c22', metalness: 0.05, roughness: 0.55 }),
    pcbEdgeBlue: std({ color: '#153a86', metalness: 0.05, roughness: 0.50 }),
    pcbEdgeRed: std({ color: '#9c1b22', metalness: 0.05, roughness: 0.50 }),
    motorWrap: std({ map: createMotor775WrapTexture(anisotropy), metalness: 0.86, roughness: 0.28, bumpMap: brushed.bumpMap, bumpScale: 0.1 }),
    bearingShield: std({ map: createBearingShieldTexture(anisotropy), metalness: 0.9, roughness: 0.22 }),
    m8HeadTop: std({ map: createM8HeadTexture(anisotropy), metalness: 0.88, roughness: 0.28 }),
    blackPillTop: phys({ map: createBlackPillTexture(anisotropy), metalness: 0.12, roughness: 0.36, clearcoat: 0.35 }),
    ibt2Top: phys({ map: createIBT2Texture(anisotropy), metalness: 0.12, roughness: 0.32, clearcoat: 0.45 }),
    mpuTop: phys({ map: createMPU6050Texture(anisotropy), metalness: 0.10, roughness: 0.34, clearcoat: 0.40 }),
    sensorTop: phys({ map: createOpticalSensorPCBTexture(anisotropy), metalness: 0.10, roughness: 0.36, clearcoat: 0.35 }),
    breadboardTop: std({ map: createBreadboardTexture(anisotropy), metalness: 0.0, roughness: 0.62 }),
    breadboardSide: std({ color: '#ece9e1', metalness: 0.0, roughness: 0.64 }),
    capSleeve: phys({ map: createElectrolyticCapTexture(anisotropy), metalness: 0.18, roughness: 0.26, clearcoat: 0.6 }),
    capTop: std({ map: createCapTopVentTexture(anisotropy), metalness: 0.9, roughness: 0.24 }),
    psuTop: std({ map: createPSUHoneycombTexture(anisotropy), metalness: 0.78, roughness: 0.36 }),
    clearCover: phys({ color: '#eef5fb', metalness: 0, roughness: 0.08, transparent: true, opacity: 0.35, clearcoat: 1.0 }),
    anisotropy,
  };
}

// Helper: cria malha, ativa sombras e permite registrar em um grupo
function addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Helper: parafuso Allen (cabeça cilíndrica com sextavado interno) orientado ao longo de +Y (padrão CylinderGeometry)
function makeSocketScrew(mats, { dHead = 5.5, hHead = 3, dShaft = 3, lShaft = 0, dark = false } = {}) {
  const g = new THREE.Group();
  const mat = dark ? mats.blackOxide : mats.steel;
  // Cabeça cilíndrica com chanfro superior
  addMesh(g, new THREE.CylinderGeometry(dHead / 2, dHead / 2, hHead * 0.85, 20), mat, [0, hHead * 0.425, 0]);
  addMesh(g, new THREE.CylinderGeometry(dHead * 0.42, dHead / 2, hHead * 0.15, 20), mat, [0, hHead * 0.925, 0]);
  // Sextavado interno escuro no topo
  addMesh(g, new THREE.CylinderGeometry(dHead * 0.26, dHead * 0.26, 0.3, 6), mats.mattePlastic, [0, hHead - 0.1, 0], [0, 0, 0], false);
  if (lShaft > 0) {
    addMesh(g, new THREE.CylinderGeometry(dShaft / 2, dShaft / 2, lShaft, 14), mats.zincThread, [0, -lShaft / 2, 0], [0, 0, 0], false);
  }
  return g;
}

// Helper: capacitor cerâmico disco "104" (100 nF) com duas pernas
function makeCeramicCap100nF(mats, legLen = 5, legSpread = 3.5) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.SphereGeometry(2.3, 14, 12), mats.ceramicCap);
  disc.scale.set(1.05, 0.48, 1.05);
  disc.position.set(0, 0, legLen + 1.8);
  disc.castShadow = true;
  g.add(disc);
  for (const s of [-1, 1]) {
    addMesh(g, new THREE.CylinderGeometry(0.28, 0.28, legLen + 1.2, 8), mats.solder, [s * legSpread / 2, 0, (legLen + 1.2) / 2], [Math.PI / 2, 0, 0], false);
  }
  return g;
}

// Helper: resistor axial 1/4W com faixas de cor reais, eixo ao longo de X, pernas descendo em -Z
function makeAxialResistor(mats, bands, span = 10, height = 3.5) {
  const g = new THREE.Group();
  // Corpo bege cerâmico (6.2 mm)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 6.2, 16), mats.resBody);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 0, height);
  body.castShadow = true;
  g.add(body);
  // Cabeças ligeiramente alargadas nas extremidades do corpo
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.22, 12, 10), mats.resBody);
    cap.position.set(s * 2.8, 0, height);
    g.add(cap);
  }
  // 4 faixas de cor
  const bx = [-2.0, -0.8, 0.4, 2.0];
  bands.forEach((col, i) => {
    const bm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: col === '#d4af37' ? 0.85 : 0.05 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.19, 1.19, 0.55, 16), bm);
    ring.rotation.z = Math.PI / 2;
    ring.position.set(bx[i], 0, height);
    g.add(ring);
  });
  // Terminais dobrados em U
  const half = span / 2;
  for (const s of [-1, 1]) {
    const horiz = Math.max(0.5, half - 3.0);
    addMesh(g, new THREE.CylinderGeometry(0.28, 0.28, horiz, 8), mats.solder, [s * (3.0 + horiz / 2), 0, height], [0, 0, Math.PI / 2], false);
    addMesh(g, new THREE.CylinderGeometry(0.28, 0.28, height + 1.5, 8), mats.solder, [s * half, 0, (height - 1.5) / 2], [Math.PI / 2, 0, 0], false);
  }
  return g;
}

// Helper: LED SMD com material emissivo individual para controle em tempo real
function makeLiveLED(size = [1.8, 1.2, 0.8], colorOn = '#22ff66', colorOff = '#1b3022') {
  const mat = new THREE.MeshStandardMaterial({
    color: colorOff,
    emissive: new THREE.Color(colorOn),
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.05,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
  mesh.userData.colorOn = colorOn;
  mesh.userData.colorOff = colorOff;
  return {
    mesh,
    set(intensity) {
      mat.emissiveIntensity = intensity;
      mat.color.set(intensity > 0.05 ? colorOn : colorOff);
    },
  };
}

// ============================================================================
// 1. MOTOR 775 (12V, 44.5 mm com anel de fluxo, ventilação, 3× 100nF, 2× M4)
// ============================================================================
export function buildMotor775(M, mats) {
  const g = new THREE.Group();
  const l_w = M.l_w ?? 96;
  const espFace = 3.5;

  // Carcaça interna de aço (Ø42 mm, Y = -3.5 até -67.5)
  addMesh(g, new THREE.CylinderGeometry(21.0, 21.0, 64, 48), mats.steel, [0, -espFace - 32, l_w]);

  // Anel externo de fluxo magnético característico do 775 (Ø44.5 mm, Y = -12 até -58) com gravação RS-775
  const flux = addMesh(g, new THREE.CylinderGeometry(22.25, 22.25, 46, 48, 1, true), mats.motorWrap, [0, -espFace - 31.5, l_w]);
  flux.rotation.y = Math.PI * 0.35;
  // Bordas do anel magnético
  for (const dy of [-8.5, -54.5]) {
    addMesh(g, new THREE.RingGeometry(21.0, 22.25, 48), mats.steel, [0, -espFace + dy, l_w], [dy > -30 ? -Math.PI / 2 : Math.PI / 2, 0, 0], false);
  }

  // Tampa traseira de nylon preto / baquelite com escovas e ventilação (Y = -67.5 até -72)
  addMesh(g, new THREE.CylinderGeometry(20.6, 19.6, 5.5, 40), mats.blackPlastic, [0, -espFace - 66.5, l_w]);
  // Anel interno de ventilação traseira (escurinho com cobre dentro)
  addMesh(g, new THREE.CylinderGeometry(14.5, 14.5, 0.8, 32), mats.mattePlastic, [0, -espFace - 69.1, l_w], [0, 0, 0], false);
  // Pás da ventoinha interna espiando atrás
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    addMesh(g, new THREE.BoxGeometry(10, 0.6, 2.2), mats.aluminum, [Math.cos(a) * 6, -espFace - 69.2, l_w + Math.sin(a) * 6], [0, a, 0], false);
  }
  // Ressalto do rolamento traseiro + ponta traseira do eixo 5 mm
  addMesh(g, new THREE.CylinderGeometry(6.8, 7.6, 2.5, 24), mats.blackPlastic, [0, -espFace - 70.4, l_w]);
  addMesh(g, new THREE.CylinderGeometry(2.5, 2.5, 7.0, 20), mats.chrome, [0, -espFace - 74.8, l_w]);

  // Ressalto frontal do mancal (Ø17.5 mm, h = 4.6 mm, saindo do braço)
  addMesh(g, new THREE.CylinderGeometry(8.75, 8.75, 4.6, 32), mats.aluminum, [0, -espFace + 2.3, l_w]);
  addMesh(g, new THREE.CylinderGeometry(5.5, 5.5, 0.8, 24), mats.blackOxide, [0, -espFace + 4.7, l_w], [0, 0, 0], false);

  // Eixo de aço polido 5 mm (17 mm para fora do ressalto)
  addMesh(g, new THREE.CylinderGeometry(2.5, 2.5, 17, 24), mats.chrome, [0, -espFace + 4.6 + 8.5, l_w]);

  // 2 parafusos Allen M4×8 prendendo o motor pela face da frente do braço (Y = 0)
  for (const s of [-1, 1]) {
    const sc = makeSocketScrew(mats, { dHead: 7.0, hHead: 3.2, dark: true });
    sc.position.set(s * 14.5, 0, l_w);
    g.add(sc);
  }

  // 2 terminais tipo pá (latão/cobre) na tampa traseira + marca vermelha no positivo (+)
  for (const s of [-1, 1]) {
    const tx = s * 11.5;
    addMesh(g, new THREE.BoxGeometry(4.6, 6.2, 0.9), mats.brass, [tx, -espFace - 71.5, l_w - 4], [0, 0, 0]);
    // Solda brilhante no terminal
    addMesh(g, new THREE.SphereGeometry(1.4, 10, 8), mats.solder, [tx, -espFace - 72.5, l_w - 4], [0, 0, 0], false);
  }
  // Marca de tinta vermelha indicando terminal positivo (+)
  addMesh(g, new THREE.CylinderGeometry(1.8, 1.8, 0.5, 14), new THREE.MeshStandardMaterial({ color: '#d92626', roughness: 0.4 }), [11.5, -espFace - 69.3, l_w + 1.8], [0, 0, 0], false);

  // 3 capacitores cerâmicos de 100 nF ("104") soldados contra ruído das escovas (tarefa M5!)
  // C1 entre os dois terminais
  const c1 = makeCeramicCap100nF(mats, 3.2, 3.8);
  c1.position.set(0, -espFace - 73.5, l_w - 4.8);
  c1.rotation.x = Math.PI; // disco para baixo a partir do barramento entre os terminais
  g.add(c1);
  // Fios de ligação de C1 aos terminais
  addMesh(g, new THREE.CylinderGeometry(0.28, 0.28, 22.5, 8), mats.solder, [0, -espFace - 73.5, l_w - 4.8], [0, 0, Math.PI / 2], false);

  // C2 e C3 de cada terminal até o ponto estanhado na carcaça metálica
  addMesh(g, new THREE.SphereGeometry(1.8, 10, 8), mats.solder, [0, -espFace - 63.5, l_w - 20.8], [0, 0, 0], false);
  for (const s of [-1, 1]) {
    const ck = makeCeramicCap100nF(mats, 2.5, 2.4);
    ck.position.set(s * 7.5, -espFace - 69.8, l_w - 14.5);
    ck.rotation.set(-Math.PI * 0.65, 0, s * 0.45);
    g.add(ck);
  }

  return {
    group: g,
    ports: {
      motorPos: new THREE.Vector3(11.5, -espFace - 73.5, l_w - 4.2),
      motorNeg: new THREE.Vector3(-11.5, -espFace - 73.5, l_w - 4.2),
    },
  };
}

// ============================================================================
// 2. MINI FLANGE DE EIXO 5 mm (alumínio usinado + 2 prisioneiros + 4× M3)
// ============================================================================
export function buildFlange5mm(M, mats) {
  const g = new THREE.Group();
  const l_w = M.l_w ?? 96;
  // y_cubo = 3..12, y_flange = 12..15
  // Cubo Ø10 × 9 mm com chanfro
  addMesh(g, new THREE.CylinderGeometry(5.0, 5.0, 8.4, 32), mats.aluminum, [0, 7.2, l_w]);
  addMesh(g, new THREE.CylinderGeometry(4.4, 5.0, 0.6, 32), mats.aluminum, [0, 3.3, l_w], [0, 0, 0], false);
  // Disco Ø22 × 3 mm com chanfro sutil
  addMesh(g, new THREE.CylinderGeometry(11.0, 11.0, 2.6, 40), mats.aluminum, [0, 13.5, l_w]);
  addMesh(g, new THREE.CylinderGeometry(10.5, 11.0, 0.4, 40), mats.aluminum, [0, 12.1, l_w], [0, 0, 0], false);

  // 2 parafusos prisioneiros (grub screws M3 pretos) a 90° no cubo
  for (const ang of [0, Math.PI / 2]) {
    addMesh(g, new THREE.CylinderGeometry(1.4, 1.4, 2.4, 10), mats.blackOxide, [Math.cos(ang) * 4.5, 7.5, l_w + Math.sin(ang) * 4.5], [Math.sin(ang) * Math.PI / 2, 0, Math.cos(ang) * Math.PI / 2], false);
  }

  // 4 parafusos M3×8 + insertos de latão na roda (PCD = 16 mm, ângulos 45° + k·90°)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const x = Math.cos(a) * 8.0, z = l_w + Math.sin(a) * 8.0;
    const sc = makeSocketScrew(mats, { dHead: 5.4, hHead: 2.6, dark: true });
    sc.position.set(x, 12.0, z);
    sc.rotation.x = Math.PI; // cabeça voltada para -Y (lado do motor)
    g.add(sc);
    // Inserto térmico M3 de latão embutido na roda (Y = 15..20)
    addMesh(g, new THREE.CylinderGeometry(2.1, 2.1, 4.5, 16), mats.brass, [x, 17.5, z], [0, 0, 0], false);
  }

  return g;
}

// ============================================================================
// 3. 12 × CONJUNTOS M8 × 16 + ARRUELA + PORCA SEXTAVADA (massas da roda)
// ============================================================================
export function buildM8Bolts(M, mats) {
  const g = new THREE.Group();
  const l_w = M.l_w ?? 96;
  const yFrente = M.y_roda_frente ?? 20;
  const rPar = 48;

  // Geometrias compartilhadas entre os 12 conjuntos (excelente performance)
  const hexHeadSide = mats.zincSteel;
  const hexHeadMats = [hexHeadSide, mats.m8HeadTop, hexHeadSide];
  const headGeo = new THREE.CylinderGeometry(13 / Math.sqrt(3), 13 / Math.sqrt(3), 4.6, 6);
  const headChamferGeo = new THREE.CylinderGeometry(11.6 / Math.sqrt(3), 13 / Math.sqrt(3), 0.7, 6);
  const washerGeo = new THREE.CylinderGeometry(8.0, 8.0, 1.6, 28);
  const shankGeo = new THREE.CylinderGeometry(4.0, 4.0, 16.0, 20);
  const nutGeo = new THREE.CylinderGeometry(13 / Math.sqrt(3), 13 / Math.sqrt(3), 6.2, 6);
  const nutChamferGeo = new THREE.CylinderGeometry(11.8 / Math.sqrt(3), 13 / Math.sqrt(3), 0.5, 6);

  for (let i = 0; i < 12; i++) {
    const ang = ((i + 0.5) * Math.PI * 2) / 12;
    const bx = Math.cos(ang) * rPar;
    const bz = l_w + Math.sin(ang) * rPar;
    const b = new THREE.Group();
    b.position.set(bx, 0, bz);

    // Arruela lisa na frente da roda (Y = 20..21.6)
    addMesh(b, washerGeo, mats.steel, [0, yFrente + 0.8, 0]);
    // Cabeça sextavada M8 com chanfro e estampa "8.8" (Y = 21.6..26.9)
    const head = addMesh(b, headGeo, hexHeadMats, [0, yFrente + 1.6 + 2.3, 0], [0, ang, 0]);
    head.castShadow = true;
    addMesh(b, headChamferGeo, hexHeadMats, [0, yFrente + 1.6 + 4.95, 0], [0, ang, 0], false);

    // Haste roscada M8×16 (Y = 5.6..21.6)
    addMesh(b, shankGeo, mats.zincThread, [0, yFrente + 1.6 - 8.0, 0]);

    // Porca sextavada M8 no alojamento de trás da roda (Y = 8..14.5)
    addMesh(b, nutGeo, mats.zincSteel, [0, yFrente - 12 + 3.1, 0], [0, ang + Math.PI / 6, 0]);
    addMesh(b, nutChamferGeo, mats.zincSteel, [0, yFrente - 12 - 0.15, 0], [Math.PI, ang + Math.PI / 6, 0], false);

    g.add(b);
  }
  return g;
}

// ============================================================================
// 4. 2 × ROLAMENTOS 608-ZZ (aço cromo + blindagem metálica estampada 608-ZZ)
// ============================================================================
export function buildBearings608ZZ(M, mats) {
  const g = new THREE.Group();
  const tubo = M.tubo_comp ?? 34;

  // Perfil de revolução de anel externo / interno
  const outerRingGeo = new THREE.CylinderGeometry(11.0, 11.0, 7.0, 36, 1, true);
  const innerRingGeo = new THREE.CylinderGeometry(5.8, 5.8, 7.0, 28, 1, true);
  const shieldGeo = new THREE.RingGeometry(4.1, 10.95, 36);

  for (const yCenter of [-3.5, -tubo + 3.5]) {
    const brg = new THREE.Group();
    brg.position.set(0, yCenter, 0);
    addMesh(brg, outerRingGeo, mats.chrome);
    addMesh(brg, innerRingGeo, mats.chrome, [0, 0, 0], [0, 0, 0], false);
    // Tampas laterais com textura 608-ZZ (frente +Y e trás -Y)
    addMesh(brg, shieldGeo, mats.bearingShield, [0, 3.45, 0], [-Math.PI / 2, 0, 0], false);
    addMesh(brg, shieldGeo, mats.bearingShield, [0, -3.45, 0], [Math.PI / 2, 0, 0], false);
    g.add(brg);
  }
  return g;
}

// ============================================================================
// 5. BARRA DE AÇO 8 mm + 2 × COLARES SCC8 + TRAVAS M3×12 NOS MANCAIS
// ============================================================================
export function buildShaftAndCollars(M, mats) {
  const g = new THREE.Group();
  const yTras = (M.y_mancal_tras ?? -55) - 3;
  const barraComp = M.barra_comp ?? 82;
  const tubo = M.tubo_comp ?? 34;
  const colarEsp = M.colar_esp ?? 8;

  // Barra SAE 1045 trefilada Ø8 × 82 mm com chanfros de 45° nas pontas
  addMesh(g, new THREE.CylinderGeometry(4.0, 4.0, barraComp - 1.6, 32), mats.steel, [0, yTras + barraComp / 2, 0]);
  addMesh(g, new THREE.CylinderGeometry(3.2, 4.0, 0.8, 32), mats.steel, [0, yTras + barraComp - 0.4, 0], [0, 0, 0], false);
  addMesh(g, new THREE.CylinderGeometry(4.0, 3.2, 0.8, 32), mats.steel, [0, yTras + 0.4, 0], [0, 0, 0], false);

  // 2 Colares de eixo SCC8 (Ø14 × 8 mm) em alumínio anodizado com parafuso de trava radial
  for (const y0 of [0, -tubo - colarEsp]) {
    const col = new THREE.Group();
    col.position.set(0, y0 + colarEsp / 2, 0);
    addMesh(col, new THREE.CylinderGeometry(7.0, 7.0, colarEsp - 0.8, 32), mats.aluminum);
    addMesh(col, new THREE.CylinderGeometry(6.5, 7.0, 0.4, 32), mats.aluminum, [0, colarEsp / 2 - 0.2, 0], [0, 0, 0], false);
    addMesh(col, new THREE.CylinderGeometry(7.0, 6.5, 0.4, 32), mats.aluminum, [0, -colarEsp / 2 + 0.2, 0], [0, 0, 0], false);
    // Parafuso prisioneiro M4 preto no colar
    addMesh(col, new THREE.CylinderGeometry(1.8, 1.8, 3.2, 12), mats.blackOxide, [5.6, 0, 3.2], [0, 0, -Math.PI / 3], false);
    g.add(col);
  }

  // 2 parafusos M3×12 de trava da barra no topo dos suportes da base + insertos de latão
  for (const yMancal of [M.y_mancal_frente ?? 9, M.y_mancal_tras ?? -55]) {
    const ym = yMancal + (M.mancal_esp ?? 12) / 2;
    const sc = makeSocketScrew(mats, { dHead: 5.5, hHead: 3.0, dark: true });
    sc.position.set(0, ym, 11);
    sc.rotation.x = Math.PI / 2;
    g.add(sc);
    addMesh(g, new THREE.CylinderGeometry(2.1, 2.1, 4.5, 16), mats.brass, [0, ym, 8.8], [Math.PI / 2, 0, 0], false);
  }

  return g;
}

// ============================================================================
// 6. 2 × SENSORES ÓPTICOS DE FENDA (LM393 / H2010) COM LEDs D0 EM QUADRATURA
// ============================================================================
export function buildOpticalSensors(M, mats) {
  const g = new THREE.Group();
  const l_w = M.l_w ?? 96;
  const r_aleta = M.r_aleta ?? 66;
  const y_aleta = (M.y_roda_frente ?? 20) - 1; // 19 mm
  const r_feixe = r_aleta - 6.5 + 2.8;         // 62.3 mm
  const h_prat = l_w - (r_aleta - 6.5 + 10.8 + 1.6); // 24.1 mm
  const angQuad = (1.25 * Math.PI * 2) / 40;
  const distSens = 2 * r_feixe * Math.sin(angQuad / 2); // 12.212 mm

  const leds = [];
  const ports = [];

  for (const [idx, s] of [[-1, -1], [1, 1]].entries()) {
    const sg = new THREE.Group();
    const xSlot = s * (distSens / 2);
    sg.position.set(xSlot, y_aleta, h_prat);
    // Se s < 0, espelha em X via rotação de 180° em Z para o PCB sair para fora (-X)
    if (s < 0) sg.rotation.z = Math.PI;

    // PCB azul 32 × 14 × 1.6 mm (estende de x = -3 até +29 no referencial local)
    const pcbMats = [mats.pcbEdgeBlue, mats.pcbEdgeBlue, mats.pcbEdgeBlue, mats.pcbEdgeBlue, mats.sensorTop, mats.pcbEdgeBlue];
    addMesh(sg, new THREE.BoxGeometry(32, 14, 1.6), pcbMats, [13, 0, 0.8]);

    // Bloco optoacoplador de fenda preto fosco (H2010): base + 2 torres de 10.8 mm com vão de 5 mm
    addMesh(sg, new RoundedBoxGeometry(6.2, 13.0, 2.2, 2, 0.4), mats.mattePlastic, [0, 0, 1.6 + 1.1]);
    for (const ty of [-4.5, 4.5]) {
      addMesh(sg, new RoundedBoxGeometry(6.0, 4.0, 10.8, 2, 0.5), mats.mattePlastic, [0, ty, 1.6 + 5.4]);
      // Janela óptica IR (emissor/fototransistor) encarando a fenda na altura do feixe (Z = 1.6 + 10.8 - 2.8 = 9.6)
      addMesh(sg, new THREE.CylinderGeometry(0.9, 0.9, 0.4, 12), new THREE.MeshStandardMaterial({ color: '#2b1038', roughness: 0.15, metalness: 0.2 }), [0, ty > 0 ? 2.45 : -2.45, 9.6], [0, 0, 0], false);
    }

    // CI comparador LM393 (SOIC-8) + 8 perninhas prateadas
    addMesh(sg, new THREE.BoxGeometry(5.0, 4.0, 1.5), mats.icBlack, [11.5, 0, 1.6 + 0.75]);
    for (let p = 0; p < 4; p++) {
      for (const py of [-2.4, 2.4]) {
        addMesh(sg, new THREE.BoxGeometry(0.45, 1.1, 0.35), mats.solder, [9.7 + p * 1.2, py, 1.85], [0, 0, 0], false);
      }
    }

    // Componentes SMD (resistores e capacitores miniatura)
    for (const [rx, ry] of [[16.5, 3.8], [16.5, -3.8], [19.2, 3.8], [19.2, -3.8]]) {
      addMesh(sg, new THREE.BoxGeometry(1.6, 0.9, 0.55), mats.icBlack, [rx, ry, 1.9], [0, 0, 0], false);
    }

    // LED PWR (verde fixo) + LED D0 (verde/ciano que pisca em quadratura com os dentes da roda!)
    const pwrLed = makeLiveLED([1.8, 1.1, 0.7], '#34d399', '#143026');
    pwrLed.mesh.position.set(22.5, 4.0, 1.95);
    pwrLed.set(1.4);
    sg.add(pwrLed.mesh);

    const sigLed = makeLiveLED([1.8, 1.1, 0.7], '#38bdf8', '#122836');
    sigLed.mesh.position.set(22.5, -4.0, 1.95);
    sg.add(sigLed.mesh);
    leds.push({ pwr: pwrLed, sig: sigLed, side: s });

    // Parafuso M3×10 + porca prendendo o sensor na prateleira em x = 22
    const sc = makeSocketScrew(mats, { dHead: 5.2, hHead: 2.5 });
    sc.position.set(22, 0, 1.6);
    sc.rotation.x = Math.PI / 2;
    sg.add(sc);
    addMesh(sg, new THREE.CylinderGeometry(3.2, 3.2, 2.4, 6), mats.zincSteel, [22, 0, -5.2], [Math.PI / 2, 0, 0], false);

    // Conector macho de 4 pinos saindo para fora (+X local) + 3 conectores DuPont pretos encaixados (VCC, GND, D0)
    addMesh(sg, new THREE.BoxGeometry(2.5, 10.6, 2.5), mats.blackPlastic, [28.0, 0, 2.8]);
    for (let k = 0; k < 4; k++) {
      const py = 3.81 - k * 2.54;
      addMesh(sg, new THREE.BoxGeometry(6.5, 0.65, 0.65), mats.gold, [31.5, py, 2.8], [0, 0, 0], false);
      if (k < 3) {
        // Capa plástica preta do jumper fêmea DuPont (A0 fica sem ligar)
        addMesh(sg, new THREE.BoxGeometry(10.5, 2.35, 2.35), mats.blackPlastic, [34.5, py, 2.8]);
      }
    }

    g.add(sg);
    // Porta do chicote no referencial do braço
    ports.push({
      side: s,
      vcc: new THREE.Vector3(xSlot + s * 39.5, y_aleta + s * 3.81, h_prat + 2.8),
      gnd: new THREE.Vector3(xSlot + s * 39.5, y_aleta + s * 1.27, h_prat + 2.8),
      d0: new THREE.Vector3(xSlot + s * 39.5, y_aleta - s * 1.27, h_prat + 2.8),
    });
  }

  return { group: g, leds, ports };
}

// ============================================================================
// 7. MPU6050 (GY-521) ATRÁS DO BRAÇO COM ESPAÇADORES 3 mm, QFN-24 E LED PWR
// ============================================================================
export function buildMPU6050(M, mats) {
  const g = new THREE.Group();
  const espBraco = M.esp_braco ?? 8;
  const mpuH = 48;

  // 2 espaçadores de náilon branco 3 mm + 2 parafusos M3×12 + insertos de latão no braço
  for (const s of [-1, 1]) {
    const x = s * 7.6;
    // Inserto térmico no braço
    addMesh(g, new THREE.CylinderGeometry(2.0, 2.0, 4.5, 14), mats.brass, [x, -espBraco + 2.2, mpuH], [0, 0, 0], false);
    // Espaçador de náilon (Y = -8 até -11)
    addMesh(g, new THREE.CylinderGeometry(2.8, 2.8, 3.0, 16), mats.nylonWhite, [x, -espBraco - 1.5, mpuH]);
    // Parafuso M3×12 pela face de trás da placa (Y = -12.6)
    const sc = makeSocketScrew(mats, { dHead: 5.0, hHead: 2.2 });
    sc.position.set(x, -espBraco - 4.6, mpuH);
    sc.rotation.x = Math.PI;
    g.add(sc);
  }

  // PCB azul GY-521 (21 × 1.6 × 16 mm), Z = 45..61, Y = -12.6..-11.0
  addMesh(g, new THREE.BoxGeometry(21, 1.6, 16), mats.pcbEdgeBlue, [0, -espBraco - 3.8, mpuH + 5]);
  // Face traseira (-Y) com serigrafia nítida (PlaneGeometry garante orientação exata da seta Y para cima!)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(21, 16), mats.mpuTop);
  face.position.set(0, -espBraco - 4.63, mpuH + 5);
  face.rotation.set(Math.PI / 2, 0, 0); // normal -Y, topo da textura (+Y local) apontando +Z (para o motor!)
  g.add(face);

  // Chip QFN-24 MPU-6050 no centro da placa (4 × 4 × 0.9 mm)
  addMesh(g, new THREE.BoxGeometry(4.2, 0.9, 4.2), mats.icBlack, [0, -espBraco - 5.05, mpuH + 5.2]);
  // Regulador SOT-23-5 3.3V (KB33)
  addMesh(g, new THREE.BoxGeometry(3.0, 1.1, 1.8), mats.icBlack, [5.6, -espBraco - 5.15, mpuH + 7.5]);
  // Capacitores e resistores SMD
  for (const [rx, rz] of [[-4.8, 56], [-4.8, 53.5], [4.5, 51], [6.5, 51]]) {
    addMesh(g, new THREE.BoxGeometry(1.5, 0.6, 0.8), mats.ceramicCap, [rx, -espBraco - 4.9, rz], [0, 0, 0], false);
  }

  // LED verde de alimentação (apaga quando "MPU6050 sem resposta" está marcado!)
  const pwrLed = makeLiveLED([1.4, 0.7, 1.0], '#22ff66', '#102818');
  pwrLed.mesh.position.set(-6.8, -espBraco - 4.95, mpuH + 8.5);
  pwrLed.set(1.5);
  g.add(pwrLed.mesh);

  // Barra de 8 pinos dourados na borda inferior (Z = 46.2) + 4 conectores DuPont encaixados (VCC, GND, SCL, SDA)
  addMesh(g, new THREE.BoxGeometry(20.2, 2.5, 2.5), mats.blackPlastic, [0, -espBraco - 5.8, mpuH - 1.5]);
  const pinPorts = {};
  const pinNames = ['vcc', 'gnd', 'scl', 'sda'];
  for (let i = 0; i < 8; i++) {
    const px = 8.89 - i * 2.54;
    addMesh(g, new THREE.BoxGeometry(0.65, 6.2, 0.65), mats.gold, [px, -espBraco - 8.2, mpuH - 1.5], [0, 0, 0], false);
    if (i < 4) {
      addMesh(g, new THREE.BoxGeometry(2.35, 10.5, 2.35), mats.blackPlastic, [px, -espBraco - 11.2, mpuH - 1.5]);
      pinPorts[pinNames[i]] = new THREE.Vector3(px, -espBraco - 16.5, mpuH - 1.5);
    }
  }

  return { group: g, pwrLed, ports: pinPorts };
}

// ============================================================================
// 8. PONTE H BTS7960 (IBT-2) NA BANDEJA: DISSIPADOR EMBAIXO + PCB VERMELHA EM CIMA
// ============================================================================
export function buildIBT2(M, mats) {
  const g = new THREE.Group();
  const zb = (M.z_base ?? -50) + (M.bandeja_altura ?? 8) + 3; // topo da bandeja = -39
  const yb = M.y_bandeja ?? -103;
  const cx = -44, cy = yb;

  g.position.set(cx, cy, zb);

  // 4 espaçadores M3 de latão elevando o IBT-2 (12 mm) + parafusos M3 nos cantos da PCB
  for (const sx of [-20.5, 20.5]) {
    for (const sy of [-20.5, 20.5]) {
      addMesh(g, new THREE.CylinderGeometry(2.6, 2.6, 12.0, 6), mats.brass, [sx, sy, 6.0], [Math.PI / 2, 0, 0]);
      const sc = makeSocketScrew(mats, { dHead: 5.0, hHead: 2.2 });
      sc.position.set(sx, sy, 13.6);
      sc.rotation.x = Math.PI / 2;
      g.add(sc);
    }
  }

  // Dissipador de alumínio extrudado aletado EMBAIXO da PCB (43 × 43 × 10.5 mm, Z = 1.5..12.0)
  addMesh(g, new THREE.BoxGeometry(43, 43, 2.5), mats.aluminum, [0, 0, 10.75]);
  for (let k = 0; k < 9; k++) {
    addMesh(g, new THREE.BoxGeometry(1.5, 43, 8.2), mats.aluminum, [-20 + k * 5, 0, 5.4]);
  }

  // PCB vermelha 49 × 49 × 1.6 mm em cima (Z = 12.0..13.6)
  const pcbMats = [mats.pcbEdgeRed, mats.pcbEdgeRed, mats.pcbEdgeRed, mats.pcbEdgeRed, mats.ibt2Top, mats.pcbEdgeRed];
  addMesh(g, new THREE.BoxGeometry(49, 49, 1.6), pcbMats, [0, 0, 12.8]);

  // Borne de parafuso verde de 4 vias (B+, B-, M+, M-) na borda +Y (virado para o motor e capacitores!)
  addMesh(g, new RoundedBoxGeometry(36, 10.5, 11.2, 2, 0.5), mats.greenTerm, [0, 18.2, 13.6 + 5.6]);
  const termX = [-13.5, -4.5, 4.5, 13.5]; // B+, B-, M+, M-
  for (const tx of termX) {
    // Rebaixo circular + cabeça de parafuso de latão com fenda
    addMesh(g, new THREE.CylinderGeometry(2.5, 2.5, 0.6, 16), mats.brass, [tx, 18.2, 13.6 + 11.0], [Math.PI / 2, 0, 0], false);
    addMesh(g, new THREE.BoxGeometry(3.6, 0.6, 0.4), mats.mattePlastic, [tx, 18.2, 13.6 + 11.35], [0, 0, 0], false);
    // Cavidade frontal de entrada do fio 14 AWG (+Y)
    addMesh(g, new THREE.BoxGeometry(5.2, 1.2, 5.2), mats.mattePlastic, [tx, 23.2, 13.6 + 4.5], [0, 0, 0], false);
  }

  // 2 × MOSFET meia-ponte BTS7960B (pacote TO-263-7 / D2PAK) lado a lado
  for (const sx of [-11.5, 11.5]) {
    // Aba térmica metálica estanhada
    addMesh(g, new THREE.BoxGeometry(10.2, 11.8, 1.4), mats.solder, [sx, 1.0, 14.3]);
    // Corpo epóxi preto
    addMesh(g, new THREE.BoxGeometry(10.0, 8.8, 4.2), mats.icBlack, [sx, -0.5, 15.8]);
    // 7 pinos dobrados saindo para -Y
    for (let p = 0; p < 7; p++) {
      addMesh(g, new THREE.BoxGeometry(0.6, 3.8, 0.5), mats.solder, [sx - 3.9 + p * 1.3, -6.5, 14.1], [0, 0, 0], false);
    }
  }

  // Buffer octal 74HC244 (SOIC-20) no centro inferior
  addMesh(g, new THREE.BoxGeometry(12.8, 7.4, 2.0), mats.icBlack, [0, -11.5, 14.6]);
  for (let p = 0; p < 10; p++) {
    for (const py of [-4.2, 4.2]) {
      addMesh(g, new THREE.BoxGeometry(0.45, 1.4, 0.35), mats.solder, [-5.4 + p * 1.2, -11.5 + py, 13.85], [0, 0, 0], false);
    }
  }

  // Capacitor SMD de alumínio (pequeno) + resistores SMD
  addMesh(g, new THREE.CylinderGeometry(3.2, 3.2, 5.4, 18), mats.aluminum, [17.5, -11.5, 16.3], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.BoxGeometry(6.8, 6.8, 0.8), mats.blackPlastic, [17.5, -11.5, 14.0], [0, 0, 0], false);

  // Conector 2×4 (8 pinos) na borda -Y (virado para a protoboard) + conectores DuPont encaixados
  addMesh(g, new THREE.BoxGeometry(11.0, 5.2, 2.6), mats.blackPlastic, [0, -19.8, 14.9]);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 2; row++) {
      const px = -3.81 + col * 2.54;
      const py = -18.5 - row * 2.54;
      addMesh(g, new THREE.BoxGeometry(0.65, 0.65, 6.5), mats.gold, [px, py, 18.0], [0, 0, 0], false);
    }
  }
  // Conectores DuPont fêmea encaixados nos 5 pinos usados (VCC, GND, R_EN+L_EN, RPWM, LPWM)
  const dupontCols = [
    [-3.81, -18.5], // VCC
    [-1.27, -18.5], // GND
    [-3.81, -21.04], // R_EN
    [-1.27, -21.04], // L_EN
    [1.27, -21.04],  // RPWM
    [3.81, -21.04],  // LPWM
  ];
  for (const [dx, dy] of dupontCols) {
    addMesh(g, new THREE.BoxGeometry(2.3, 2.3, 10.2), mats.blackPlastic, [dx, dy, 21.8]);
  }

  // LED indicador de atividade / energia do IBT-2
  const led = makeLiveLED([2.0, 1.2, 0.8], '#ff4d4d', '#3a1414');
  led.mesh.position.set(-16.5, -14.5, 14.0);
  led.set(0.8);
  g.add(led.mesh);

  // Portas de conexão em coordenadas globais do CAD
  const toWorld = (x, y, z) => new THREE.Vector3(cx + x, cy + y, zb + z);
  return {
    group: g,
    led,
    ports: {
      bPos: toWorld(termX[0], 23.2, 18.1),
      bNeg: toWorld(termX[1], 23.2, 18.1),
      mPos: toWorld(termX[2], 23.2, 18.1),
      mNeg: toWorld(termX[3], 23.2, 18.1),
      vcc: toWorld(-3.81, -18.5, 27.0),
      gnd: toWorld(-1.27, -18.5, 27.0),
      en: toWorld(-2.54, -21.04, 27.0),
      rpwm: toWorld(1.27, -21.04, 27.0),
      lpwm: toWorld(3.81, -21.04, 27.0),
    },
  };
}

// ============================================================================
// 9. BARRAMENTO 12 V: 2 × 4700 µF / 35 V + CERÂMICO 100 nF + RESISTOR R1 10 kΩ
// ============================================================================
export function buildBusCapacitors(M, mats) {
  const g = new THREE.Group();
  const zb = (M.z_base ?? -50) + (M.bandeja_altura ?? 8) + 3; // -39
  const yb = M.y_bandeja ?? -103;

  // 2 capacitores eletrolíticos radiais Ø16 × 30 mm deitados lado a lado na metade direita da bandeja
  // (a menos de 5 cm dos bornes B+/B- do IBT-2, com a faixa "−" bem visível!)
  const capPositions = [[32, yb + 12, zb + 8.5], [32, yb - 10, zb + 8.5]];
  for (const [cx, cy, cz] of capPositions) {
    const cap = new THREE.Group();
    cap.position.set(cx, cy, cz);
    // Deitado ao longo de X (tampa metálica para +X, terminais saindo em -X direção aos fios B+/B-)
    cap.rotation.z = -Math.PI / 2;

    // Cilindro com rótulo 4700µF 35V e faixa prateada negativa
    const body = addMesh(cap, new THREE.CylinderGeometry(8.0, 8.0, 29.0, 32, 1, true), mats.capSleeve);
    body.rotation.y = Math.PI * 0.62; // deixa texto e faixa "−" voltados para cima (+Z)
    // Tampa de alumínio com vinco K-vent (topo +Y local → +X no CAD)
    addMesh(cap, new THREE.CircleGeometry(7.95, 32), mats.capTop, [0, 14.52, 0], [-Math.PI / 2, 0, 0], false);
    // Vedação de borracha preta na base (-Y local → -X no CAD)
    addMesh(cap, new THREE.CylinderGeometry(7.8, 7.8, 0.8, 28), mats.mattePlastic, [0, -14.5, 0], [0, 0, 0], false);

    // 2 pernas radiais + termo-retrátil preto na solda com os fios 14 AWG
    for (const [dz, isNeg] of [[-3.5, true], [3.5, false]]) {
      addMesh(cap, new THREE.CylinderGeometry(0.45, 0.45, 9.5, 8), mats.solder, [0, -19.2, dz], [0, 0, 0], false);
      addMesh(cap, new THREE.CylinderGeometry(1.4, 1.4, 6.0, 10), mats.heatshrink, [0, -21.0, dz], [0, 0, 0], false);
    }
    // Abraçadeira plástica (zip-tie) prendendo o capacitor à bandeja
    addMesh(cap, new THREE.TorusGeometry(8.25, 0.65, 8, 32), mats.blackPlastic, [0, 2, 0], [Math.PI / 2, 0, 0], false);

    g.add(cap);
  }

  // Capacitor cerâmico 100 nF ("104") junto aos terminais dos eletrolíticos
  const c100 = makeCeramicCap100nF(mats, 4.0, 3.8);
  c100.position.set(11, yb + 2, zb + 4);
  g.add(c100);

  // Resistor R1 de 10 kΩ (marrom, preto, laranja, dourado) soldado no fio B+ com termo-retrátil
  const r1 = makeAxialResistor(mats, ['#6b3a19', '#141414', '#e86a17', '#d4af37'], 12, 5.5);
  r1.position.set(11, yb - 16, zb + 1.0);
  r1.rotation.z = Math.PI / 2;
  g.add(r1);
  // Termo-retrátil nas emendas do R1
  addMesh(g, new THREE.CylinderGeometry(1.3, 1.3, 5.5, 10), mats.heatshrink, [11, yb - 23.5, zb + 6.5], [0, 0, 0], false);

  return {
    group: g,
    ports: {
      busPosIn: new THREE.Vector3(11, yb + 12, zb + 11.5),
      busNegIn: new THREE.Vector3(11, yb + 12, zb + 5.5),
      busPosOut: new THREE.Vector3(11, yb - 10, zb + 11.5),
      busNegOut: new THREE.Vector3(11, yb - 10, zb + 5.5),
      r1Out: new THREE.Vector3(11, yb - 26.0, zb + 6.5),
    },
  };
}

// ============================================================================
// 10. PROTOBOARD 830 FUROS + COMPONENTES DISCRETOS (R2, R3, C1, JUMPERS T1-T8)
// ============================================================================
export function buildBreadboard(M, mats) {
  const g = new THREE.Group();
  const zp = (M.z_base ?? -50) - 6; // zMesa = -56
  const yp = (M.y_bandeja ?? -103) - 72; // -175
  const cx = 12;

  g.position.set(cx, yp, zp);

  // Corpo ABS creme 165 × 55 × 9 mm com textura realista de 830 furos no topo (+Z)
  const bbMats = [mats.breadboardSide, mats.breadboardSide, mats.breadboardSide, mats.breadboardSide, mats.breadboardTop, mats.breadboardSide];
  addMesh(g, new THREE.BoxGeometry(165, 55, 9), bbMats, [0, 0, 4.5]);

  // Encaixes laterais (dovetail tabs) característicos da MB-102
  for (const tx of [-52, 0, 52]) {
    addMesh(g, new THREE.BoxGeometry(7.5, 2.2, 6.5), mats.breadboardSide, [tx, 28.2, 3.8], [0, 0, 0], false);
  }
  for (const ty of [-14, 14]) {
    addMesh(g, new THREE.BoxGeometry(2.2, 7.5, 6.5), mats.breadboardSide, [-83.2, ty, 3.8], [0, 0, 0], false);
  }

  // Componentes discretos reais espetados na protoboard (seção P de parte_eletrica.html):
  // R3 = 10 kΩ (marrom, preto, laranja, dourado): fileira do B10 ao trilho −
  const r3 = makeAxialResistor(mats, ['#6b3a19', '#141414', '#e86a17', '#d4af37'], 11, 4.2);
  r3.position.set(39, -18.5, 9.0);
  r3.rotation.z = Math.PI / 2;
  g.add(r3);

  // C1 = 100 nF ("104") cerâmico: fileira do A4 ao trilho −
  const c1 = makeCeramicCap100nF(mats, 4.0, 4.0);
  c1.position.set(22, -17.5, 9.0);
  c1.rotation.z = Math.PI / 2;
  g.add(c1);

  // R2 = 2,2 kΩ (vermelho, vermelho, vermelho, dourado): nó do A4 (fileira 23) ao trilho −
  const r2 = makeAxialResistor(mats, ['#cc2222', '#cc2222', '#cc2222', '#d4af37'], 11, 4.2);
  r2.position.set(-8, -18.5, 9.0);
  r2.rotation.z = Math.PI / 2;
  g.add(r2);

  // Jumpers fixos na protoboard (T1..T4 alimentação e T7 nó A4)
  const addJumper = (pts, color, r = 0.55) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, 18, r, 8, false);
    addMesh(g, geo, new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.05 }), [0, 0, 0], [0, 0, 0], true);
  };
  // T1: G esquerda → trilho - esquerda (preto)
  addJumper([[44, -14, 9], [44, -19, 14.5], [44, -24.5, 9]], '#1b1b1f');
  // T2: G direita → trilho - direita (preto)
  addJumper([[3, 14, 9], [3, 18, 14.5], [3, 20.5, 9]], '#1b1b1f');
  // T3: 3V3 direita → trilho + direita (magenta 3V3)
  addJumper([[0.5, 14, 9], [0.5, 19, 15.5], [0.5, 24.5, 9]], '#d6119a');
  // T4: ponte GND entre trilho - esquerda e trilho - direita (preto)
  addJumper([[-16, -24.5, 9], [-18, -10, 17], [-18, 10, 17], [-16, 20.5, 9]], '#1b1b1f');
  // T7: fileira A4 até nó A4 (marrom)
  addJumper([[22, -13, 9], [7, -15, 15.5], [-8, -13, 9]], '#8d5524');

  // Conectores DuPont machos/fêmeas espetados nos pontos onde chegam os chicotes externos
  const plugPoints = [
    [-8, -10.5],  // T22 medida 12V (nó A4)
    [39, -13.0],  // T19 EN (B10)
    [33, -13.0],  // T18 LPWM (B1)
    [30.5, -13.0], // T17 RPWM (B0)
    [41.5, -13.0], // T20 VCC IBT-2
    [46.5, -24.5], // T21 GND IBT-2
    [13, 13.0],   // T11 MPU SCL (B6)
    [10.5, 13.0], // T12 MPU SDA (B7)
    [23, 13.0],   // T15 Sensor A (A15)
    [20.5, 13.0], // T16 Sensor B (B3)
    [-5, 24.5],   // T9/T13 3V3 módulos
    [-2, 20.5],   // T10/T14 GND módulos
  ];
  for (const [px, py] of plugPoints) {
    addMesh(g, new THREE.BoxGeometry(2.3, 2.3, 8.5), mats.blackPlastic, [px, py, 9 + 4.25]);
  }

  const toWorld = (x, y, z) => new THREE.Vector3(cx + x, yp + y, zp + z);
  return {
    group: g,
    ports: {
      nodeA4: toWorld(-8, -10.5, 17.5),
      en: toWorld(39, -13.0, 17.5),
      lpwm: toWorld(33, -13.0, 17.5),
      rpwm: toWorld(30.5, -13.0, 17.5),
      ibtVcc: toWorld(41.5, -13.0, 17.5),
      ibtGnd: toWorld(46.5, -24.5, 17.5),
      scl: toWorld(13, 13.0, 17.5),
      sda: toWorld(10.5, 13.0, 17.5),
      encA: toWorld(23, 13.0, 17.5),
      encB: toWorld(20.5, 13.0, 17.5),
      mod3v3: toWorld(-5, 24.5, 17.5),
      modGnd: toWorld(-2, 20.5, 17.5),
    },
  };
}

// ============================================================================
// 11. WEACT BLACK PILL STM32F411CEU6 (MCU 45°, USB-C, BOTÕES KEY/NRST/BOOT0, LED PC13 AO VIVO!)
// ============================================================================
export function buildBlackPill(M, mats) {
  const g = new THREE.Group();
  const zp = (M.z_base ?? -50) - 6; // -56
  const yp = (M.y_bandeja ?? -103) - 72; // -175
  const cx = 36;

  g.position.set(cx, yp, zp + 9); // apoiada no topo da protoboard

  // 2 barras de pinos 1×20 (plástico preto + 40 pinos dourados)
  for (const sy of [-7.62, 7.62]) {
    addMesh(g, new THREE.BoxGeometry(50.8, 2.5, 5.2), mats.blackPlastic, [0, sy, 2.6]);
    for (let i = 0; i < 20; i++) {
      const px = -24.13 + i * 2.54;
      addMesh(g, new THREE.BoxGeometry(0.65, 0.65, 8.8), mats.gold, [px, sy, 4.4], [0, 0, 0], false);
    }
  }

  // PCB preta fosca 52.8 × 20.8 × 1.6 mm com serigrafia completa WeAct Studio
  const pcbMats = [mats.pcbEdgeBlack, mats.pcbEdgeBlack, mats.pcbEdgeBlack, mats.pcbEdgeBlack, mats.blackPillTop, mats.pcbEdgeBlack];
  addMesh(g, new THREE.BoxGeometry(52.8, 20.8, 1.6), pcbMats, [0, 0, 8.5 + 0.8]);

  const zTop = 10.1;

  // Microcontrolador STM32F411CEU6 (UFQFPN-48) rotacionado 45° (assinatura visual da Black Pill!)
  const mcu = addMesh(g, new THREE.BoxGeometry(7.2, 7.2, 1.0), mats.icBlack, [0.5, 0, zTop + 0.5], [0, 0, Math.PI / 4]);
  mcu.castShadow = true;
  // Marcação sutil do pino 1
  addMesh(g, new THREE.CylinderGeometry(0.45, 0.45, 0.12, 10), mats.aluminum, [-2.5, 0, zTop + 1.02], [Math.PI / 2, 0, 0], false);

  // Conector USB-C metálico na extremidade direita (+X = +26.4)
  addMesh(g, new RoundedBoxGeometry(7.5, 9.0, 3.2, 2, 0.6), mats.steel, [24.2, 0, zTop + 1.6]);
  addMesh(g, new THREE.BoxGeometry(0.8, 6.8, 1.6), mats.mattePlastic, [27.7, 0, zTop + 1.6], [0, 0, 0], false);

  // Barra SWD de 4 pinos angulada na extremidade esquerda (-X = -26.4)
  addMesh(g, new THREE.BoxGeometry(2.5, 10.4, 2.5), mats.blackPlastic, [-24.8, 0, zTop + 1.25]);
  for (let i = 0; i < 4; i++) {
    addMesh(g, new THREE.BoxGeometry(6.0, 0.6, 0.6), mats.gold, [-28.2, -3.81 + i * 2.54, zTop + 1.25], [0, 0, 0], false);
  }

  // 3 micro-botões táteis SMD: KEY (PA0), NRST e BOOT0
  const buttons = [
    [11.8, 3.4, 'KEY'],
    [11.8, -3.4, 'NRST'],
    [15.8, -3.4, 'BOOT0'],
  ];
  for (const [bx, by] of buttons) {
    addMesh(g, new THREE.BoxGeometry(3.2, 2.4, 1.0), mats.steel, [bx, by, zTop + 0.5]);
    addMesh(g, new THREE.CylinderGeometry(0.75, 0.75, 0.8, 12), mats.nylonWhite, [bx, by, zTop + 1.2], [Math.PI / 2, 0, 0], false);
  }

  // Cristal de 25 MHz (caixa metálica SMD) + cristal 32.768 kHz + regulador 3.3V SOT-23
  addMesh(g, new THREE.BoxGeometry(3.2, 2.5, 0.8), mats.aluminum, [-7.2, -3.2, zTop + 0.4]);
  addMesh(g, new THREE.BoxGeometry(3.2, 1.5, 0.7), mats.darkAlu, [-7.2, 3.2, zTop + 0.35]);
  addMesh(g, new THREE.BoxGeometry(2.8, 1.6, 1.0), mats.icBlack, [16.5, 3.6, zTop + 0.5]);

  // Componentes SMD extras (capacitores cerâmicos de desacoplamento e resistores)
  for (const [sx, sy] of [[-11, 0], [-13.5, 2], [-13.5, -2], [7, 3.6], [7, -3.6], [19, 3.6]]) {
    addMesh(g, new THREE.BoxGeometry(1.4, 0.8, 0.5), mats.ceramicCap, [sx, sy, zTop + 0.25], [0, 0, 0], false);
  }

  // LED vermelho PWR (sempre aceso via USB-C)
  const pwrLed = makeLiveLED([1.6, 1.0, 0.7], '#ff3333', '#3b1212');
  pwrLed.mesh.position.set(18.5, 4.4, zTop + 0.35);
  pwrLed.set(1.6);
  g.add(pwrLed.mesh);

  // LED azul PC13 do usuário (pisca exatamente conforme o estado do firmware!)
  const pc13Led = makeLiveLED([1.8, 1.1, 0.8], '#3b82f6', '#101e36');
  pc13Led.mesh.position.set(-12.5, -3.6, zTop + 0.4);
  g.add(pc13Led.mesh);

  // Halo sutil do LED azul PC13 (point light suave de curto alcance)
  const pc13Light = new THREE.PointLight('#3b82f6', 0, 0.045, 2);
  pc13Light.position.set(-12.5, -3.6, zTop + 2.5);
  g.add(pc13Light);

  // Plugue do cabo USB-C encaixado na Black Pill
  addMesh(g, new RoundedBoxGeometry(14, 10.6, 5.4, 2, 1.0), mats.blackPlastic, [34.5, 0, zTop + 1.6]);
  addMesh(g, new THREE.CylinderGeometry(2.6, 3.2, 6.0, 14), mats.blackPlastic, [43.5, 0, zTop + 1.6], [0, 0, Math.PI / 2]);

  return {
    group: g,
    pwrLed,
    pc13Led,
    pc13Light,
    usbPort: new THREE.Vector3(cx + 46.0, yp, zp + 9 + zTop + 1.6),
  };
}

// ============================================================================
// 12. FONTE CHAVEADA 12 V 10 A ("COLMEIA" S-120-12) NA BANCADA COM LED DC OK
// ============================================================================
export function buildPowerSupply12V(M, mats) {
  const g = new THREE.Group();
  const zMesa = (M.z_base ?? -50) - 6; // -56
  const cx = -152, cy = -126;
  const W = 78, D = 112, H = 36;

  g.position.set(cx, cy, zMesa);

  // Carcaça metálica de alumínio escovado com tampa perfurada colmeia + etiqueta técnica
  const boxMats = [mats.aluminum, mats.aluminum, mats.aluminum, mats.aluminum, mats.psuTop, mats.aluminum];
  addMesh(g, new THREE.BoxGeometry(W, D, H), boxMats, [0, 0, H / 2]);

  // Régua de bornes de 5 vias (L, N, ⏚, -V, +V) na extremidade +Y (virada para a frente/bandeja)
  addMesh(g, new THREE.BoxGeometry(W - 8, 14, 14), mats.blackPlastic, [0, D / 2 + 4, 11]);
  const bx = [-24, -12, 0, 12, 24];
  for (let i = 0; i < 5; i++) {
    // Divisórias da barra de bornes
    if (i < 4) addMesh(g, new THREE.BoxGeometry(1.4, 15, 15.5), mats.blackPlastic, [bx[i] + 6, D / 2 + 4, 11.5], [0, 0, 0], false);
    // Parafuso de latão do borne
    addMesh(g, new THREE.CylinderGeometry(3.2, 3.2, 1.6, 16), mats.brass, [bx[i], D / 2 + 4, 18.2], [Math.PI / 2, 0, 0], false);
    addMesh(g, new THREE.BoxGeometry(4.6, 0.8, 0.5), mats.mattePlastic, [bx[i], D / 2 + 4, 19.1], [0, 0, 0], false);
  }
  // Tampa protetora acrílica basculante sobre os bornes
  addMesh(g, new THREE.BoxGeometry(W - 6, 15, 1.2), mats.clearCover, [0, D / 2 + 4, 20.5], [0, 0, 0], false);

  // Trimpot azul "+V ADJ" ao lado dos bornes
  addMesh(g, new THREE.CylinderGeometry(2.6, 2.6, 2.0, 14), new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 }), [33, D / 2 - 4, H + 0.4], [Math.PI / 2, 0, 0], false);

  // LED verde DC OK (apaga quando "Fonte desligada da tomada" está marcada!)
  const dcLed = makeLiveLED([2.6, 2.6, 1.6], '#22ff66', '#102818');
  dcLed.mesh.position.set(24, D / 2 - 6, H + 0.4);
  dcLed.set(1.8);
  g.add(dcLed.mesh);

  const dcLight = new THREE.PointLight('#22ff66', 0.08, 0.05, 2);
  dcLight.position.set(24, D / 2 - 6, H + 4);
  g.add(dcLight);

  return {
    group: g,
    dcLed,
    dcLight,
    ports: {
      vPos: new THREE.Vector3(cx + bx[4], cy + D / 2 + 10, zMesa + 14),
      vNeg: new THREE.Vector3(cx + bx[3], cy + D / 2 + 10, zMesa + 14),
      acIn: new THREE.Vector3(cx + bx[0], cy + D / 2 + 10, zMesa + 12),
    },
  };
}

// ============================================================================
// 13. FIXADORES EXTRAS NAS PEÇAS IMPRESSAS (insertos M3, parafusos bandeja/proteção/suporte)
// ============================================================================
export function buildPrintedFasteners(M, mats) {
  const fixo = new THREE.Group();
  const braco = new THREE.Group();

  const zBase = M.z_base ?? -50;
  const yb = M.y_bandeja ?? -103;
  const bandejaTop = zBase + (M.bandeja_altura ?? 8) + 3;

  // 4 parafusos M3×8 + insertos de latão prendendo a bandeja nas 4 colunas da base
  for (const sx of [-69, 69]) {
    for (const sy of [-27, 27]) {
      const sc = makeSocketScrew(mats, { dHead: 5.4, hHead: 2.6 });
      sc.position.set(sx, yb + sy, bandejaTop);
      sc.rotation.x = Math.PI / 2;
      fixo.add(sc);
      addMesh(fixo, new THREE.CylinderGeometry(2.1, 2.1, 4.0, 12), mats.brass, [sx, yb + sy, bandejaTop - 5.5], [Math.PI / 2, 0, 0], false);
    }
  }

  // 2 parafusos M3×16 + insertos prendendo o policarbonato nos postes da base
  for (const sx of [-60, 60]) {
    const sc = makeSocketScrew(mats, { dHead: 5.4, hHead: 2.8 });
    sc.position.set(sx, M.base_y_frente ?? 45, zBase + 20);
    fixo.add(sc);
    addMesh(fixo, new THREE.CylinderGeometry(2.1, 2.1, 4.5, 12), mats.brass, [sx, (M.prot_y ?? 39) - 3.8, zBase + 20], [0, 0, 0], false);
  }

  // 4 parafusos M4 nos cantos da base prendendo na bancada
  for (const sx of [-78, 78]) {
    for (const y of [-(M.base_y_tras ?? 140) + 7, (M.base_y_frente ?? 45) - 7]) {
      const sc = makeSocketScrew(mats, { dHead: 7.2, hHead: 3.2, dark: true });
      sc.position.set(sx, y, zBase);
      sc.rotation.x = Math.PI / 2;
      fixo.add(sc);
    }
  }

  // 2 parafusos M3×10 + insertos prendendo o suporte dos sensores na frente do braço
  for (const sx of [-12, 12]) {
    const sc = makeSocketScrew(mats, { dHead: 5.2, hHead: 2.6 });
    sc.position.set(sx, 3.0, 33);
    braco.add(sc);
    addMesh(braco, new THREE.CylinderGeometry(2.1, 2.1, 4.2, 12), mats.brass, [sx, -2.1, 33], [0, 0, 0], false);
  }

  return { fixo, braco };
}
