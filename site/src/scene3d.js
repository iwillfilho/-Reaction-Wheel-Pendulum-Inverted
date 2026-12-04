// Cena 3D realista do pêndulo de roda de reação (usada pela simulação e pela página de CAD):
// - Peças impressas (PETG / TPU) e proteção de policarbonato vêm dos STLs exatos do CAD (rwp/cad),
//   com projeção UV automática de linhas de camada FDM (0,2 mm) na direção real de impressão.
// - Todos os componentes comprados (Motor 775, Black Pill, IBT-2, MPU6050, 2× LM393, 608-ZZ,
//   flange 5 mm, 12× M8×16, barra 8 mm + SCC8, 2× 4700 µF, protoboard 830 furos, fonte 12 V colmeia)
//   são construídos com geometria multi-material PBR, serigrafia legível e LEDs ao vivo.
// - Chicotes estáticos e flexíveis (laço no pivô que acompanha theta em tempo real).
//
// Coordenadas do CAD: mm, origem no pivô, Z ao longo do braço em pé, Y ao longo do pivô
// (positivo para o lado da roda). O grupo "braço" gira em torno de Y (theta); o grupo
// "roda" gira em torno do eixo do motor (phi), 96 mm acima do pivô.
import * as T3 from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { css } from './shell.js';
import { PARTS } from './data.js';
import {
  createFDMLayerTextures,
  createTPUBumpTexture,
  createWoodWorkbenchTextures,
} from './textures3d.js';
import {
  createMaterialLibrary,
  buildMotor775,
  buildFlange5mm,
  buildM8Bolts,
  buildBearings608ZZ,
  buildShaftAndCollars,
  buildOpticalSensors,
  buildMPU6050,
  buildIBT2,
  buildBusCapacitors,
  buildBreadboard,
  buildBlackPill,
  buildPowerSupply12V,
  buildPrintedFasteners,
} from './components3d.js';
import { buildWiringHarnesses } from './wires3d.js';

const THREE = T3;
// cores em hexadecimal são sRGB (sem isto o three r147 as trata como lineares e tudo sai desbotado)
if (THREE.ColorManagement && 'legacyMode' in THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;

// Peças vindas diretamente dos STLs impressos / chapa do CAD:
// [grupo, cor, tipoMaterial, rótulo, deslocamento na vista explodida (mm), eixoCamada ('z'|'y')]
const PECAS_STL = {
  base: ['fixo', '#5c6773', 'petg', 'Base (PETG)', [0, 0, -32], 'z'],
  bandeja: ['fixo', '#2a4648', 'petg', 'Bandeja (PETG)', [0, -32, -12], 'z'],
  almofadas: ['fixo', '#191b1f', 'tpu', 'Almofadas de TPU', [0, 0, -14], 'z'],
  protecao: ['fixo', '#d6eef8', 'poly', 'Proteção (PC)', [0, 82, 0], 'z'],
  braco: ['braco', '#326ea8', 'petg', 'Braço (PETG)', [0, 0, 0], 'y'],
  suporte_sensores: ['braco', '#d8a81c', 'petg', 'Suporte dos sensores', [0, 26, -24], 'z'],
  roda: ['roda', '#eb7f17', 'petg', 'Roda (PETG)', [0, 56, 0], 'y'],
  marca: ['roda', '#ffffff', 'flat', '', [0, 56, 0], 'y'],
};
const PART_KEY = { marca: 'roda' };

// Gera coordenadas UV em malhas STL (que não trazem UVs) alinhando o eixo V com a direção de impressão FDM
function computePrintUVs(geo, layerAxis = 'z', scale = 0.025) {
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i)), nz = Math.abs(nrm.getZ(i));
    let u, v;
    if (layerAxis === 'y') {
      // Peça impressa com a face da frente (Y) na mesa: camadas perpendiculares a Y
      u = (nx > nz ? z : x) * scale;
      v = y * scale;
    } else {
      // Peça impressa em pé (Z): camadas perpendiculares a Z
      u = (nx > ny ? y : x) * scale;
      v = z * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

export function criarCena(host, { medidas, explodir = true, onSelect } = {}) {
  const M = Object.assign({ l_w: 96, z_base: -50, y_bandeja: -103, bandeja_altura: 8 }, medidas || {});
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  renderer.physicallyCorrectLights = false;
  host.prepend(renderer.domElement);

  const labelR = new CSS2DRenderer();
  labelR.domElement.className = 'css2d';
  host.insertBefore(labelR.domElement, renderer.domElement.nextSibling);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.005, 10);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.055;
  controls.maxDistance = 2.0;

  // Iluminação de bancada / estúdio: PMREM + luz principal quente + preenchimento frio atrás (ilumina eletrônica e MPU)
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#f6f8fc', '#4e5866', 0.42));

  const sun = new THREE.DirectionalLight('#fffaf2', 1.45);
  sun.position.set(0.36, 0.85, 0.52);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -0.42, right: 0.42, top: 0.42, bottom: -0.42, near: 0.05, far: 3.0 });
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.008;
  scene.add(sun);

  const fill = new THREE.DirectionalLight('#d8e8ff', 0.52);
  fill.position.set(-0.45, 0.45, -0.55);
  scene.add(fill);

  // mundo: CAD (mm, Z para cima) → three (m, Y para cima), frente (lado da roda) virada para +z
  const mundo = new THREE.Group(); mundo.rotation.y = Math.PI; scene.add(mundo);
  const cad = new THREE.Group(); cad.rotation.x = -Math.PI / 2; cad.scale.setScalar(0.001); mundo.add(cad);
  const fixo = new THREE.Group(), braco = new THREE.Group(), rodaEixo = new THREE.Group(), roda = new THREE.Group();
  cad.add(fixo, braco);
  braco.add(rodaEixo);
  rodaEixo.position.set(0, 0, M.l_w);
  rodaEixo.add(roda);
  roda.position.set(0, 0, -M.l_w);
  scene.updateMatrixWorld(true);
  const grupos = { fixo, braco, roda };

  const pickables = [], partMeshes = {}, anchors = {}, explode = [];
  const registra = (mesh, key) => {
    mesh.userData.part = key;
    (partMeshes[key] = partMeshes[key] || []).push(mesh);
    pickables.push(mesh);
  };

  // Clona materiais por peça para que o destaque (hover/seleção) não afete outra peça que use o mesmo metal/plástico
  function registraGrupo(group, key, parentGroup, explodeVec, labelTxt, labelOffset = [0, 0, 12]) {
    parentGroup.add(group);
    const matMap = new Map();
    const cloneMat = (m) => {
      if (!m) return m;
      if (!matMap.has(m)) matMap.set(m, m.clone());
      return matMap.get(m);
    };
    group.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.userData.colorOn) {
        obj.userData.isLiveLed = true;
      } else if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(cloneMat);
      } else {
        obj.material = cloneMat(obj.material);
      }
      registra(obj, key);
    });
    if (explodeVec) {
      explode.push({ mesh: group, p0: group.position.clone(), d: new THREE.Vector3(...explodeVec) });
    }
    if (labelTxt) {
      group.updateWorldMatrix(true, true);
      const bb = new THREE.Box3().setFromObject(group);
      // Converte bbox de volta para local de parentGroup para ancorar rótulo no referencial CAD
      const inv = parentGroup.matrixWorld.clone().invert();
      bb.applyMatrix4(inv);
      const c = bb.getCenter(new THREE.Vector3());
      const grpName = parentGroup === braco ? 'braco' : parentGroup === roda ? 'roda' : 'fixo';
      anchors[key] = [labelTxt, [c.x + labelOffset[0], c.y + labelOffset[1], bb.max.z + labelOffset[2]], grpName];
    }
  }

  // ---- Bancada de madeira realista ----
  const zMesa = M.z_base - 6;
  const wood = createWoodWorkbenchTextures(maxAniso);
  const mesaMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    bumpMap: wood.bumpMap,
    bumpScale: 0.45,
    roughnessMap: wood.roughnessMap,
    roughness: 0.78,
    metalness: 0.0,
  });
  const mesaEdgeMat = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.72, metalness: 0.0 });
  const mesa = new THREE.Mesh(
    new THREE.BoxGeometry(920, 620, 22),
    [mesaEdgeMat, mesaEdgeMat, mesaEdgeMat, mesaEdgeMat, mesaMat, mesaEdgeMat]
  );
  mesa.position.set(-20, -68, zMesa - 11);
  mesa.receiveShadow = true;
  fixo.add(mesa);

  // ---- Biblioteca de materiais PBR e componentes detalhados ----
  const mats = createMaterialLibrary(maxAniso);
  const fdm = createFDMLayerTextures(maxAniso);
  const tpuBump = createTPUBumpTexture(maxAniso);

  const motorObj = buildMotor775(M, mats);
  registraGrupo(motorObj.group, 'motor', braco, [0, -72, 0], 'Motor 775');

  const flangeGrp = buildFlange5mm(M, mats);
  registraGrupo(flangeGrp, 'flange', roda, [0, 32, 0], 'Flange 5 mm');

  const m8Grp = buildM8Bolts(M, mats);
  registraGrupo(m8Grp, 'parafusos_m8', roda, [0, 78, 0], 'Massas M8');

  const rolGrp = buildBearings608ZZ(M, mats);
  registraGrupo(rolGrp, 'rolamentos', braco, [0, 42, 0], 'Rolamentos 608-ZZ');

  const barraGrp = buildShaftAndCollars(M, mats);
  registraGrupo(barraGrp, 'barra', fixo, [0, 70, 0], 'Barra 8 mm e SCC8');

  const sensObj = buildOpticalSensors(M, mats);
  registraGrupo(sensObj.group, 'sensores', braco, [0, 28, -42], 'Sensores ópticos (LM393)');

  const mpuObj = buildMPU6050(M, mats);
  registraGrupo(mpuObj.group, 'mpu6050', braco, [0, -44, 0], 'MPU6050 (GY-521)');

  const ibtObj = buildIBT2(M, mats);
  registraGrupo(ibtObj.group, 'ibt2', fixo, [-12, -36, 16], 'IBT-2 (BTS7960)');

  const busObj = buildBusCapacitors(M, mats);
  registraGrupo(busObj.group, 'barramento', fixo, [16, -34, 18], '2 × 4700 µF + R1');

  const bbObj = buildBreadboard(M, mats);
  registraGrupo(bbObj.group, 'protoboard', fixo, [0, -56, 0], 'Protoboard 830 furos', [-22, 0, 12]);

  const bpObj = buildBlackPill(M, mats);
  registraGrupo(bpObj.group, 'blackpill', fixo, [0, -56, 28], 'Black Pill STM32F411');

  const psuObj = buildPowerSupply12V(M, mats);
  registraGrupo(psuObj.group, 'fonte', fixo, [-46, -30, 0], 'Fonte 12 V 10 A');

  // Fixadores extras (insertos de latão, parafusos da bandeja, proteção, base e suporte)
  const fasteners = buildPrintedFasteners(M, mats);
  fixo.add(fasteners.fixo);
  braco.add(fasteners.braco);
  explode.push({ mesh: fasteners.fixo, p0: fasteners.fixo.position.clone(), d: new THREE.Vector3(0, 0, -24) });

  // ---- Chicotes elétricos estáticos e flexíveis ----
  const wires = buildWiringHarnesses(M, {
    motor: motorObj.ports,
    mpu: mpuObj.ports,
    sensors: sensObj.ports,
    ibt: ibtObj.ports,
    bus: busObj.ports,
    bb: bbObj.ports,
    bp: bpObj,
    psu: psuObj.ports,
  });
  const wiresWrap = new THREE.Group();
  wiresWrap.add(wires.staticGroup, wires.dynamicGroup);
  fixo.add(wiresWrap);
  let wiresUserVisible = true;
  let lastExplode = 0;

  // ---- Carregamento dos STLs das peças impressas + proteção de policarbonato ----
  let protEdges = null;
  const carregadas = (async () => {
    const loader = new STLLoader();
    await Promise.all(Object.entries(PECAS_STL).map(async ([nome, [grupo, cor, tipo, rot, ex, axis]]) => {
      const geo = await new Promise((res, rej) => loader.load(`/cad/montagem/${nome}.stl`, res, undefined, rej));
      geo.computeVertexNormals();
      if (tipo === 'petg' || tipo === 'tpu') computePrintUVs(geo, axis, tipo === 'tpu' ? 0.04 : 0.032);

      let mat;
      if (tipo === 'poly') {
        mat = new THREE.MeshPhysicalMaterial({
          color: cor,
          roughness: 0.06,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          reflectivity: 0.9,
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
      } else if (tipo === 'petg') {
        mat = new THREE.MeshPhysicalMaterial({
          color: cor,
          roughness: 0.44,
          metalness: 0.0,
          clearcoat: 0.28,
          clearcoatRoughness: 0.35,
          bumpMap: fdm.bumpMap,
          bumpScale: 0.16,
          roughnessMap: fdm.roughnessMap,
        });
      } else if (tipo === 'tpu') {
        mat = new THREE.MeshStandardMaterial({
          color: cor,
          roughness: 0.88,
          metalness: 0.0,
          bumpMap: tpuBump,
          bumpScale: 0.22,
        });
      } else {
        mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.4, metalness: 0 });
      }

      const mesh = new THREE.Mesh(geo, mat);
      const transp = tipo === 'poly';
      mesh.castShadow = !transp;
      mesh.receiveShadow = true;
      grupos[grupo].add(mesh);

      // Borda sutil de vidro/policarbonato na chapa de proteção para realismo óptico
      if (transp) {
        const eg = new THREE.EdgesGeometry(geo, 25);
        protEdges = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: '#9ecae0', transparent: true, opacity: 0.55 }));
        mesh.add(protEdges);
      }

      const key = PART_KEY[nome] || nome;
      registra(mesh, key);
      geo.computeBoundingBox();
      const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3());
      if (rot) anchors[key] = anchors[key] || [rot, [c.x, c.y, bb.max.z + 8], grupo];
      explode.push({ mesh, p0: mesh.position.clone(), d: new THREE.Vector3(...ex) });
    }));

    // Rótulos 2D
    for (const [key, [txt, pos, grupo]] of Object.entries(anchors)) {
      const o = new THREE.Object3D();
      o.position.set(...pos);
      (grupos[grupo] || fixo).add(o);
      const d = document.createElement('div');
      d.className = 'lbl hide';
      d.textContent = txt;
      o.add(new CSS2DObject(d));
      anchors[key].push(d);
    }
    return true;
  })();

  // câmeras (m, no referencial do three)
  const CAMS = {
    geral: [[0.35, 0.21, 0.43], [0.01, 0.03, -0.03]],
    frente: [[0, 0.07, 0.46], [0, 0.05, 0]],
    lado: [[0.47, 0.08, -0.02], [0, 0.04, -0.04]],
    eletronica: [[0.14, 0.21, -0.43], [0.02, -0.03, -0.14]],
    pivo: [[0.11, 0.05, 0.14], [0, 0.0, 0]],
  };
  let camAnim = null;
  const flyTo = (pos, tgt) => {
    camAnim = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...tgt), k: 0 };
  };
  camera.position.set(...CAMS.geral[0]);
  controls.target.set(...CAMS.geral[1]);

  // seleção e destaque
  let hovered = null, selected = null;
  const forEachMat = (mesh, fn) => {
    if (Array.isArray(mesh.material)) mesh.material.forEach(fn);
    else if (mesh.material) fn(mesh.material);
  };
  const paint = (key, on, s) => {
    const col = css('--accent') || '#f08a3c';
    (partMeshes[key] || []).forEach(m => {
      if (m.userData.isLiveLed) return;
      forEachMat(m, mat => {
        if (mat.emissive) {
          mat.emissive.set(on ? col : '#000000');
          mat.emissiveIntensity = on ? s : 0;
        }
      });
    });
  };
  function select(key) {
    if (selected && selected !== key) paint(selected, false);
    selected = key;
    if (key) paint(key, true, 0.32);
    onSelect && onSelect(key);
  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const visivel = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const vis = pickables.filter(visivel);
    const allHits = ray.intersectObjects(vis, false);
    const hit = allHits.find(h => h.object.userData.part !== 'protecao') || allHits[0];
    return hit ? hit.object.userData.part : null;
  }
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down) return;
    const mv = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    down = null;
    if (mv < 5) select(pick(e));
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || down) return;
    const k = pick(e);
    if (k !== hovered) {
      if (hovered && hovered !== selected) paint(hovered, false);
      hovered = k;
      if (k && k !== selected) paint(k, true, 0.16);
      renderer.domElement.style.cursor = k ? 'pointer' : 'grab';
    }
  });

  function focusPart(key) {
    const ms = partMeshes[key];
    if (!ms || !ms.length) return;
    const bb = new THREE.Box3();
    ms.forEach(m => bb.expandByObject(m));
    const c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()).length();
    const dir = camera.position.clone().sub(controls.target).normalize();
    flyTo(c.clone().addScaledVector(dir, Math.max(0.085, sz * 1.9)).toArray(), c.toArray());
    select(key);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    labelR.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  const theme = () => { scene.background = new THREE.Color(css('--scene') || '#d9e0e6'); };
  theme();

  // corte: plano vertical que passa pelo pivô (mostra a pilha do eixo)
  const corte = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  function setCut(on) {
    for (const ms of Object.values(partMeshes)) {
      ms.forEach(m => {
        forEachMat(m, mat => {
          mat.clippingPlanes = on ? [corte] : [];
          mat.clipShadows = on;
          mat.side = on ? THREE.DoubleSide : (m.userData.part === 'protecao' ? THREE.DoubleSide : THREE.FrontSide);
          mat.needsUpdate = true;
        });
      });
    }
  }

  // ---- Estado ao vivo dos LEDs (Black Pill PC13, sensores ópticos em quadratura, MPU6050, IBT-2, Fonte 12 V) ----
  function setTelemetry({ state = 'PARADO', fault = 0, t = 0, phi = 0, imuFalha = false, fonteFora = false, duty = 0, enable = false } = {}) {
    // 1. LED azul PC13 da Black Pill (tabela exata do firmware / ligacoes.md)
    let pc13On = false;
    if (state === 'PARADO') pc13On = (t % 1.0) < 0.09;
    else if (state === 'CALIBRA') pc13On = (t % 0.16) < 0.08;
    else if (state === 'ARMADO') pc13On = (t % 0.46) < 0.23;
    else if (state === 'EQUILIBRA') pc13On = true;
    else if (state === 'MANUAL') pc13On = (t % 0.20) < 0.10;
    else if (state === 'FALHA') {
      const cyc = t % 3.0;
      const idx = Math.floor(cyc / 0.28);
      pc13On = idx < Math.max(1, fault) && (cyc % 0.28) < 0.13;
    }
    bpObj.pc13Led.set(pc13On ? 2.4 : 0);
    bpObj.pc13Light.intensity = pc13On ? 0.14 : 0;

    // 2. LEDs D0 dos 2 sensores ópticos em quadratura (40 dentes por volta, defasados de 90°)
    const toothPhase = phi * 40;
    const sigA = Math.sin(toothPhase) >= 0;
    const sigB = Math.cos(toothPhase) >= 0;
    for (const sl of sensObj.leds) {
      sl.sig.set((sl.side > 0 ? sigA : sigB) ? 1.8 : 0);
    }

    // 3. LED verde do MPU6050 (apaga se simular falha de I2C / sensor desconectado)
    mpuObj.pwrLed.set(imuFalha ? 0 : 1.5);

    // 4. LED verde DC OK da Fonte 12 V e LED de potência do IBT-2
    psuObj.dcLed.set(fonteFora ? 0 : 1.8);
    psuObj.dcLight.intensity = fonteFora ? 0 : 0.08;
    ibtObj.led.set(fonteFora ? 0 : (enable ? 0.9 + Math.min(1.5, Math.abs(duty) * 2.0) : 0.35));
  }

  let lastTheta = 0;

  return {
    carregadas, CAMS, flyTo, focusPart, select, theme, setCut, setTelemetry,
    setPose(theta, phi) {
      braco.rotation.y = theta;
      rodaEixo.rotation.y = phi;
      if (Math.abs(theta - lastTheta) > 1e-5) {
        wires.updatePose(theta);
        lastTheta = theta;
      }
    },
    setExplode(k) {
      lastExplode = k;
      for (const e of explode) e.mesh.position.copy(e.p0).addScaledVector(e.d, k);
      wiresWrap.visible = wiresUserVisible && k < 0.03;
    },
    setWires(v) {
      wiresUserVisible = v;
      wiresWrap.visible = v && lastExplode < 0.03;
    },
    setLabels(v) { for (const a of Object.values(anchors)) if (a[3]) a[3].classList.toggle('hide', !v); },
    setVisible(key, v) {
      (partMeshes[key] || []).forEach(m => { m.visible = v; });
      if (key === 'blackpill') bpObj.pc13Light.visible = v;
      if (key === 'fonte') psuObj.dcLight.visible = v;
    },
    render() {
      if (camAnim) {
        camAnim.k = Math.min(1, camAnim.k + 0.045);
        const e = 1 - Math.pow(1 - camAnim.k, 3);
        camera.position.lerpVectors(camAnim.p0, camAnim.p1, e);
        controls.target.lerpVectors(camAnim.t0, camAnim.t1, e);
        if (camAnim.k >= 1) camAnim = null;
      }
      controls.update();
      renderer.render(scene, camera);
      labelR.render(scene, camera);
    },
    parts: PARTS,
  };
}
