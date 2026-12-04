// Texturas procedurais PBR e serigrafias de alta resolução para os componentes reais do RWP.
// Todas geradas via CanvasTexture sem dependências externas, com encoding sRGB para cor e linear para bump/roughness.
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalizeTex(canvas, { color = true, repeat = [1, 1], anisotropy = 8, wrap = THREE.ClampToEdgeWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = color ? THREE.sRGBEncoding : THREE.LinearEncoding;
  tex.wrapS = tex.wrapT = wrap;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// 1. Linhas de camada FDM (PETG 0,2 mm) para bumpMap / roughnessMap das peças impressas
export function createFDMLayerTextures(anisotropy = 8) {
  const [cb, gb] = makeCanvas(256, 256);
  const [cr, gr] = makeCanvas(256, 256);
  for (let y = 0; y < 256; y++) {
    // 32 camadas por tile com leve variação orgânica de extrusão
    const phase = (y / 8) * Math.PI * 2;
    const ridge = 0.5 + 0.42 * Math.sin(phase) + 0.08 * Math.sin(phase * 2 + 0.7);
    const jitter = (Math.sin(y * 12.9898) * 43758.5453) % 1;
    const v = Math.round(Math.max(0, Math.min(255, (ridge + jitter * 0.06) * 255)));
    gb.fillStyle = `rgb(${v},${v},${v})`;
    gb.fillRect(0, y, 256, 1);

    // Cristas mais lisas (PETG semi-brilhante), vales entre camadas mais foscos
    const rv = Math.round(90 + (1 - ridge) * 110);
    gr.fillStyle = `rgb(${rv},${rv},${rv})`;
    gr.fillRect(0, y, 256, 1);
  }
  // Micro-variação horizontal de extrusão
  gb.fillStyle = 'rgba(0,0,0,0.03)';
  for (let i = 0; i < 600; i++) {
    const x = (i * 73) % 256, y = (i * 19) % 256;
    gb.fillRect(x, y, 12, 1);
  }
  return {
    bumpMap: finalizeTex(cb, { color: false, repeat: [6, 6], wrap: THREE.RepeatWrapping, anisotropy }),
    roughnessMap: finalizeTex(cr, { color: false, repeat: [6, 6], wrap: THREE.RepeatWrapping, anisotropy }),
  };
}

// 2. Micro-textura fosca emborrachada para TPU 95A
export function createTPUBumpTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(128, 128);
  const img = g.createImageData(128, 128);
  let s = 42;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(105 + rnd() * 55);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return finalizeTex(c, { color: false, repeat: [4, 4], wrap: THREE.RepeatWrapping, anisotropy });
}

// 3. Metal escovado (aço da barra, anel magnético do motor 775, flange, alumínio)
export function createBrushedMetalTextures(anisotropy = 8) {
  const [cb, gb] = makeCanvas(512, 256);
  const [cr, gr] = makeCanvas(512, 256);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, 512, 256);
  gr.fillStyle = '#555555'; gr.fillRect(0, 0, 512, 256);
  let s = 1337;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let y = 0; y < 256; y++) {
    const a = 110 + Math.round(rnd() * 40);
    gb.fillStyle = `rgb(${a},${a},${a})`;
    gb.fillRect(0, y, 512, 1);
    const r = 55 + Math.round(rnd() * 55);
    gr.fillStyle = `rgb(${r},${r},${r})`;
    gr.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 400; i++) {
    const y = Math.floor(rnd() * 256);
    const x = Math.floor(rnd() * 512);
    const w = 40 + Math.floor(rnd() * 140);
    const bright = rnd() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)';
    gb.fillStyle = bright;
    gb.fillRect(x, y, w, 1);
  }
  return {
    bumpMap: finalizeTex(cb, { color: false, repeat: [2, 2], wrap: THREE.RepeatWrapping, anisotropy }),
    roughnessMap: finalizeTex(cr, { color: false, repeat: [2, 2], wrap: THREE.RepeatWrapping, anisotropy }),
  };
}

// 4. Bancada de madeira realista (carvalho/pinho de laboratório)
export function createWoodWorkbenchTextures(anisotropy = 8) {
  const [cc, gc] = makeCanvas(1024, 1024);
  const [cb, gb] = makeCanvas(1024, 1024);
  const [cr, gr] = makeCanvas(1024, 1024);

  // Base de tábuas coladas (tampo de bancada tipo butcher-block)
  const planks = 8;
  const ph = 1024 / planks;
  let s = 98765;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const tone = (rnd() - 0.5) * 18;
    const r0 = Math.round(166 + tone), g0 = Math.round(126 + tone * 0.8), b0 = Math.round(86 + tone * 0.55);
    gc.fillStyle = `rgb(${r0},${g0},${b0})`;
    gc.fillRect(0, y0, 1024, ph);
    gb.fillStyle = '#848484';
    gb.fillRect(0, y0, 1024, ph);
    gr.fillStyle = '#b8b8b8';
    gr.fillRect(0, y0, 1024, ph);

    const freq = 0.014 + rnd() * 0.012;
    const amp = 4 + rnd() * 7;
    const off = rnd() * 100;
    for (let i = 0; i < 65; i++) {
      const gy = y0 + (i / 65) * ph;
      const dark = rnd();
      gc.strokeStyle = dark > 0.55
        ? `rgba(74, 48, 25, ${0.08 + rnd() * 0.14})`
        : `rgba(218, 182, 138, ${0.06 + rnd() * 0.1})`;
      gc.lineWidth = 1 + rnd() * 2.2;
      gc.beginPath();
      for (let x = 0; x <= 1024; x += 32) {
        const dy = Math.sin(x * freq + off + i * 0.25) * amp * 0.45;
        x === 0 ? gc.moveTo(x, gy + dy) : gc.lineTo(x, gy + dy);
      }
      gc.stroke();

      gb.strokeStyle = dark > 0.55 ? 'rgba(40,40,40,0.16)' : 'rgba(210,210,210,0.1)';
      gb.lineWidth = 1.4;
      gb.beginPath();
      for (let x = 0; x <= 1024; x += 32) {
        const dy = Math.sin(x * freq + off + i * 0.25) * amp * 0.45;
        x === 0 ? gb.moveTo(x, gy + dy) : gb.lineTo(x, gy + dy);
      }
      gb.stroke();
    }
    // Junta entre tábuas
    gc.fillStyle = 'rgba(55, 36, 18, 0.35)';
    gc.fillRect(0, y0, 1024, 2);
    gb.fillStyle = '#303030';
    gb.fillRect(0, y0, 1024, 2);
    gr.fillStyle = '#e0e0e0';
    gr.fillRect(0, y0, 1024, 2);
  }
  return {
    map: finalizeTex(cc, { color: true, repeat: [2, 1.4], wrap: THREE.RepeatWrapping, anisotropy }),
    bumpMap: finalizeTex(cb, { color: false, repeat: [2, 1.4], wrap: THREE.RepeatWrapping, anisotropy }),
    roughnessMap: finalizeTex(cr, { color: false, repeat: [2, 1.4], wrap: THREE.RepeatWrapping, anisotropy }),
  };
}

// 5. Etiqueta / estampa da carcaça do Motor 775 (anel magnético + gravação RS-775)
export function createMotor775WrapTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(1024, 512);
  // Aço zincado/escovado
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#c8cdd3');
  grad.addColorStop(0.5, '#d7dce1');
  grad.addColorStop(1, '#bcc2c9');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);

  // Linhas finas de aço laminado
  for (let i = 0; i < 180; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    g.fillRect(0, (i * 3) % 512, 1024, 1);
  }

  // Rasgos laterais de ventilação estampados no anel de fluxo
  g.fillStyle = '#24272c';
  for (let k = 0; k < 4; k++) {
    const x = 90 + k * 256;
    g.beginPath();
    g.roundRect(x - 42, 46, 84, 34, 12);
    g.roundRect(x - 42, 432, 84, 34, 12);
    g.fill();
    // Fios de cobre do enrolamento espiando pela ventilação
    g.fillStyle = '#9a5222';
    g.fillRect(x - 32, 54, 64, 18);
    g.fillRect(x - 32, 440, 64, 18);
    g.fillStyle = '#24272c';
  }

  // Gravação a laser no corpo do motor
  g.save();
  g.fillStyle = 'rgba(35, 40, 48, 0.72)';
  g.font = '700 34px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.fillText('RS-775SH  12V DC', 512, 232);
  g.font = '500 22px "JetBrains Mono", monospace';
  g.fillText('4000 RPM · DOUBLE BALL BEARING', 512, 272);
  g.strokeStyle = 'rgba(35, 40, 48, 0.35)';
  g.lineWidth = 2;
  g.strokeRect(270, 188, 484, 106);
  g.restore();

  return finalizeTex(c, { color: true, anisotropy });
}

// 6. Blindagem metálica do rolamento 608-ZZ
export function createBearingShieldTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#aeb5bd';
  g.fillRect(0, 0, 512, 512);
  const cx = 256, cy = 256;

  // Anel externo (aço cromo)
  const gr = g.createRadialGradient(cx, cy, 80, cx, cy, 256);
  gr.addColorStop(0, '#cfd5dc');
  gr.addColorStop(0.38, '#bfc6ce');
  gr.addColorStop(0.41, '#444a52');
  gr.addColorStop(0.45, '#9ea6b0');
  gr.addColorStop(0.76, '#b8c0c8');
  gr.addColorStop(0.80, '#3d434b');
  gr.addColorStop(0.84, '#d8dde3');
  gr.addColorStop(1, '#b8bec6');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(cx, cy, 256, 0, Math.PI * 2);
  g.fill();

  // Sulco estampado da tampa ZZ
  g.strokeStyle = 'rgba(50,55,62,0.45)';
  g.lineWidth = 5;
  g.beginPath(); g.arc(cx, cy, 165, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.4)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, 160, 0, Math.PI * 2); g.stroke();

  // Texto "608Z" estampado na blindagem
  g.fillStyle = 'rgba(42,46,52,0.65)';
  g.font = '700 28px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.fillText('608-ZZ', cx, cy - 125);
  g.font = '600 20px "JetBrains Mono", monospace';
  g.fillText('GBR', cx, cy + 146);

  return finalizeTex(c, { color: true, anisotropy });
}

// 7. Estampa "8.8" da cabeça de parafuso M8
export function createM8HeadTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(256, 256);
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, '#cfd5dc');
  gr.addColorStop(0.75, '#b6bdc5');
  gr.addColorStop(1, '#98a0a9');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);

  // Anel de usinagem no topo da cabeça
  g.strokeStyle = 'rgba(60,65,72,0.35)';
  g.lineWidth = 4;
  g.beginPath(); g.arc(128, 128, 86, 0, Math.PI * 2); g.stroke();

  g.fillStyle = 'rgba(55,60,68,0.58)';
  g.font = '700 42px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('8.8', 128, 96);
  g.font = '600 22px sans-serif';
  g.fillText('A2', 128, 162);

  return finalizeTex(c, { color: true, anisotropy });
}

// 8. Rosca metálica M8 (bump map para o corpo do parafuso)
export function createThreadBumpTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(64, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.round(128 + 115 * Math.sin((y / 12) * Math.PI * 2));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(0, y, 64, 1);
  }
  return finalizeTex(c, { color: false, repeat: [1, 1.5], wrap: THREE.RepeatWrapping, anisotropy });
}

// 9. Serigrafia realista da WeAct Black Pill STM32F411CEU6 (52.8 × 20.8 mm)
export function createBlackPillTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(1024, 404);
  // Soldermask preto fosco
  g.fillStyle = '#15171c';
  g.fillRect(0, 0, 1024, 404);

  // Trilhas sutis sob a máscara preta
  g.strokeStyle = 'rgba(42, 47, 56, 0.55)';
  g.lineWidth = 3;
  for (let i = 0; i < 20; i++) {
    const x = 62 + i * 47.4;
    g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 125); g.lineTo(500, 202); g.stroke();
    g.beginPath(); g.moveTo(x, 364); g.lineTo(x, 280); g.lineTo(500, 202); g.stroke();
  }

  // Borda branca serigrafada
  g.strokeStyle = 'rgba(235,238,244,0.35)';
  g.lineWidth = 3;
  g.strokeRect(8, 8, 1008, 388);

  // Pinout real WeAct Black Pill (USB-C na direita x=1024, SWD na esquerda x=0)
  // Top row (y = 32): lado esquerdo olhando com USB-C para baixo → 5V, G, 3V3 perto do USB-C
  const topPins = ['VB', 'C13', 'C14', 'C15', 'R', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'B0', 'B1', 'B2', 'B10', '3V3', 'G', '5V'];
  const botPins = ['3V3', 'G', '5V', 'B9', 'B8', 'B7', 'B6', 'B5', 'B4', 'B3', 'A15', 'A12', 'A11', 'A10', 'A9', 'A8', 'B15', 'B14', 'B13', 'B12'];

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 20; i++) {
    const x = 62 + i * 47.4;
    // Pads ENIG dourados + furo
    for (const y of [32, 372]) {
      g.fillStyle = '#d4af37';
      g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0d0e11';
      g.beginPath(); g.arc(x, y, 6.5, 0, Math.PI * 2); g.fill();
    }
    // Labels dos pinos
    g.fillStyle = '#e5e9f0';
    g.font = '700 17px "JetBrains Mono", monospace';
    g.fillText(topPins[i], x, 64);
    g.fillText(botPins[i], x, 340);
  }

  // Silkscreen central
  g.fillStyle = '#e8ecf2';
  g.font = '700 22px "IBM Plex Sans", sans-serif';
  g.textAlign = 'left';
  g.fillText('WeAct Studio', 165, 118);
  g.font = '600 16px "JetBrains Mono", monospace';
  g.fillStyle = '#b9c2cf';
  g.fillText('STM32F411CEU6', 165, 142);
  g.fillText('V3.1 · 25MHz', 165, 294);

  // Marcações de botões e LEDs
  g.fillStyle = '#dfe5ee';
  g.font = '700 16px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.fillText('KEY', 738, 115);
  g.fillText('NRST', 738, 290);
  g.fillText('BOOT0', 816, 290);
  g.fillText('C13', 260, 268);
  g.fillText('PWR', 855, 115);
  g.fillText('SWD', 38, 202);

  return finalizeTex(c, { color: true, anisotropy });
}

// 10. Serigrafia realista da Ponte H IBT-2 (BTS7960 43A) - PCB vermelha 50 × 50 mm
export function createIBT2Texture(anisotropy = 8) {
  const [c, g] = makeCanvas(1024, 1024);
  // Soldermask vermelho vivo característico do módulo IBT-2
  g.fillStyle = '#b41d24';
  g.fillRect(0, 0, 1024, 1024);

  // Trilhas largas de potência (cobre estanhado visível sob o vermelho)
  g.fillStyle = '#c82930';
  g.fillRect(70, 90, 884, 240);
  g.fillRect(70, 360, 380, 320);
  g.fillRect(574, 360, 380, 320);

  // Áreas de solda estanhada grossa para reforço de corrente (característica icônica do IBT-2)
  g.fillStyle = '#cfd5dc';
  g.fillRect(105, 340, 120, 42);
  g.fillRect(320, 340, 120, 42);
  g.fillRect(584, 340, 120, 42);
  g.fillRect(799, 340, 120, 42);

  // Contorno branco
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 6;
  g.strokeRect(22, 22, 980, 980);

  // 4 furos de fixação M3 com anel estanhado
  for (const [x, y] of [[68, 68], [956, 68], [68, 956], [956, 956]]) {
    g.fillStyle = '#d4dae0';
    g.beginPath(); g.arc(x, y, 36, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#201010';
    g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.fill();
  }

  // Etiquetas dos bornes de potência no topo (B+, B-, M+, M-)
  g.fillStyle = '#ffffff';
  g.font = '700 48px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  const bornes = ['B+', 'B−', 'M+', 'M−'];
  bornes.forEach((lbl, i) => {
    g.fillText(lbl, 210 + i * 200, 290);
  });

  // Silkscreen central
  g.font = '700 54px "IBM Plex Sans", sans-serif';
  g.fillText('IBT_2  BTS7960', 512, 745);
  g.font = '600 32px "JetBrains Mono", monospace';
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillText('43A HIGH-POWER H-BRIDGE', 512, 795);

  // Pinout do conector de 8 pinos na parte inferior
  g.font = '700 22px "JetBrains Mono", monospace';
  g.fillText('VCC  GND  R_IS  L_IS', 512, 856);
  g.fillText('R_EN L_EN RPWM LPWM', 512, 982);

  return finalizeTex(c, { color: true, anisotropy });
}

// 11. Serigrafia realista do MPU6050 (GY-521) - 21 × 16 mm
export function createMPU6050Texture(anisotropy = 8) {
  const [c, g] = makeCanvas(512, 390);
  // Azul royal clássico do GY-521
  g.fillStyle = '#1844a8';
  g.fillRect(0, 0, 512, 390);

  // Trilhas leves
  g.strokeStyle = 'rgba(48, 102, 220, 0.5)';
  g.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const x = 56 + i * 57;
    g.beginPath(); g.moveTo(x, 340); g.lineTo(x, 260); g.lineTo(256, 195); g.stroke();
  }

  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 4;
  g.strokeRect(10, 10, 492, 370);

  // Furos de montagem M3 (parte inferior/superior)
  for (const x of [70, 442]) {
    g.fillStyle = '#d4af37';
    g.beginPath(); g.arc(x, 82, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#101824';
    g.beginPath(); g.arc(x, 82, 18, 0, Math.PI * 2); g.fill();
  }

  // Setas dos eixos X e Y (seta Y apontando para cima, para o motor!)
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 5;
  // Eixo Y para cima
  g.beginPath(); g.moveTo(92, 250); g.lineTo(92, 155); g.stroke();
  g.beginPath(); g.moveTo(92, 144); g.lineTo(80, 166); g.lineTo(104, 166); g.closePath(); g.fill();
  // Eixo X para a direita
  g.beginPath(); g.moveTo(92, 250); g.lineTo(175, 250); g.stroke();
  g.beginPath(); g.moveTo(186, 250); g.lineTo(164, 238); g.lineTo(164, 262); g.closePath(); g.fill();

  g.font = '700 28px "JetBrains Mono", monospace';
  g.fillText('Y', 105, 168);
  g.fillText('X', 165, 232);

  // Nome da placa
  g.textAlign = 'center';
  g.font = '700 38px "IBM Plex Sans", sans-serif';
  g.fillText('GY-521', 256, 78);
  g.font = '600 22px "JetBrains Mono", monospace';
  g.fillText('MPU-6050', 256, 114);

  // Pads do header de 8 pinos
  const pins = ['VCC', 'GND', 'SCL', 'SDA', 'XDA', 'XCL', 'AD0', 'INT'];
  for (let i = 0; i < 8; i++) {
    const x = 56 + i * 57;
    g.fillStyle = '#d4af37';
    g.beginPath(); g.arc(x, 344, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#101420';
    g.beginPath(); g.arc(x, 344, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 18px "JetBrains Mono", monospace';
    g.fillText(pins[i], x, 314);
  }

  return finalizeTex(c, { color: true, anisotropy });
}

// 12. Serigrafia do Sensor Óptico de Fenda LM393 (32 × 14 mm)
export function createOpticalSensorPCBTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(512, 224);
  g.fillStyle = '#1748a0';
  g.fillRect(0, 0, 512, 224);
  g.strokeStyle = 'rgba(255,255,255,0.72)';
  g.lineWidth = 4;
  g.strokeRect(8, 8, 496, 208);

  // Marcação do bloco optoacoplador (esquerda x=0..96)
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.strokeRect(16, 24, 84, 176);

  // Textos
  g.fillStyle = '#ffffff';
  g.font = '700 26px "JetBrains Mono", monospace';
  g.fillText('LM393', 190, 54);
  g.font = '600 18px "JetBrains Mono", monospace';
  g.fillText('PWR', 352, 52);
  g.fillText('D0', 356, 194);

  // Pinos na extremidade direita
  const lbls = ['VCC', 'GND', 'D0', 'A0'];
  lbls.forEach((l, i) => {
    const y = 44 + i * 45;
    g.fillStyle = '#d4af37';
    g.beginPath(); g.arc(478, y, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0e1420';
    g.beginPath(); g.arc(478, y, 5.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 17px "JetBrains Mono", monospace';
    g.textAlign = 'right';
    g.fillText(l, 458, y + 6);
  });

  // Furo M3 de fixação (alinhado com x = 22 mm na placa de 32 mm: u = 25/32 → x = 400)
  g.fillStyle = '#d4af37';
  g.beginPath(); g.arc(400, 112, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#11161f';
  g.beginPath(); g.arc(400, 112, 17, 0, Math.PI * 2); g.fill();

  return finalizeTex(c, { color: true, anisotropy });
}

// 13. Protoboard MB-102 de 830 furos (165 × 55 mm) com fita no trilho + não usado
export function createBreadboardTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(2048, 682);
  // Corpo branco-creme ABS
  g.fillStyle = '#f1efe8';
  g.fillRect(0, 0, 2048, 682);

  // Sombra sutil do canal central DIP
  const cg = g.createLinearGradient(0, 316, 0, 366);
  cg.addColorStop(0, '#d2cfc6');
  cg.addColorStop(0.25, '#e2dfd7');
  cg.addColorStop(0.75, '#e2dfd7');
  cg.addColorStop(1, '#c8c5bc');
  g.fillStyle = cg;
  g.fillRect(14, 318, 2020, 46);

  // Linhas dos trilhos de alimentação (+ vermelho, - azul)
  // Em cima (y baixo) e embaixo (y alto)
  const drawRailLine = (y, col) => {
    g.fillStyle = col;
    // Corte central sutil (como em muitas MB-102)
    g.fillRect(92, y, 895, 7);
    g.fillRect(1061, y, 895, 7);
  };
  drawRailLine(34, '#d93838');   // + topo
  drawRailLine(126, '#2364d2');  // - topo
  drawRailLine(550, '#d93838');  // + baixo (trilho + esquerdo na orientação da Black Pill → coberto com fita!)
  drawRailLine(642, '#2364d2');  // - baixo

  // Sinais + e -
  g.font = '700 26px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const x of [52, 1996]) {
    g.fillStyle = '#d93838'; g.fillText('+', x, 38); g.fillText('+', x, 554);
    g.fillStyle = '#2364d2'; g.fillText('−', x, 130); g.fillText('−', x, 646);
  }

  // Helper de furo chanfrado de protoboard
  const hole = (x, y) => {
    g.fillStyle = '#c8c5bc';
    g.fillRect(x - 8, y - 8, 16, 16);
    g.fillStyle = '#26282c';
    g.fillRect(x - 5.5, y - 5.5, 11, 11);
  };

  // 63 colunas principais (passo ~30.8 px)
  const xStart = 66, dx = 30.88;
  const rowsTop = [174, 204, 234, 264, 294];
  const rowsBot = [388, 418, 448, 478, 508];
  for (let col = 0; col < 63; col++) {
    const x = xStart + col * dx;
    for (const y of rowsTop) hole(x, y);
    for (const y of rowsBot) hole(x, y);
    // Números a cada 5 colunas
    if (col === 0 || (col + 1) % 5 === 0) {
      g.fillStyle = '#6c7078';
      g.font = '600 18px "JetBrains Mono", monospace';
      g.fillText(String(col + 1), x, 151);
      g.fillText(String(col + 1), x, 531);
    }
  }

  // Letras das fileiras (a-j)
  const letters = ['j', 'i', 'h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'];
  const allRows = [...rowsTop, ...rowsBot];
  g.fillStyle = '#6c7078';
  g.font = '700 17px "JetBrains Mono", monospace';
  allRows.forEach((y, i) => {
    g.fillText(letters[i], 30, y);
    g.fillText(letters[i], 2018, y);
  });

  // Furos dos trilhos de alimentação (10 grupos de 5 furos)
  for (let grp = 0; grp < 10; grp++) {
    const gx = 104 + grp * 184 + (grp >= 5 ? 36 : 0);
    for (let k = 0; k < 5; k++) {
      const x = gx + k * 30.88;
      hole(x, 62);  hole(x, 98);
      hole(x, 582); hole(x, 618);
    }
  }

  // Fita crepe/isolante amarela cobrindo o trilho + não utilizado (detalhe fiel do guia parte_eletrica.html!)
  g.fillStyle = 'rgba(232, 206, 128, 0.88)';
  g.fillRect(80, 542, 1888, 54);
  g.fillStyle = 'rgba(130, 96, 28, 0.72)';
  g.font = '700 20px "JetBrains Mono", monospace';
  g.fillText('TRILHO + NÃO USAR (5V ISOLADO)', 1024, 570);

  return finalizeTex(c, { color: true, anisotropy });
}

// 14. Invólucro do capacitor eletrolítico 4700 µF / 35 V
export function createElectrolyticCapTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(1024, 512);
  // PVC azul-marinho bem escuro / preto acetinado
  g.fillStyle = '#121d2f';
  g.fillRect(0, 0, 1024, 512);

  // Faixa prateada/cinza clara de polaridade negativa (−)
  const sg = g.createLinearGradient(680, 0, 810, 0);
  sg.addColorStop(0, '#c6cdd6');
  sg.addColorStop(0.5, '#e8edf2');
  sg.addColorStop(1, '#bcc4ce');
  g.fillStyle = sg;
  g.fillRect(685, 0, 125, 512);

  // Símbolos "−" pretos dentro da faixa de polaridade
  g.fillStyle = '#121d2f';
  for (const y of [96, 256, 416]) {
    g.fillRect(722, y - 10, 50, 20);
  }

  // Texto técnico em branco/prata ao redor do cilindro
  g.save();
  g.fillStyle = '#dce3ec';
  g.font = '700 44px "IBM Plex Sans", sans-serif';
  g.textAlign = 'center';
  g.fillText('4700µF  35V', 340, 180);
  g.font = '600 30px "JetBrains Mono", monospace';
  g.fillStyle = '#b4c0cf';
  g.fillText('105°C  LOW ESR', 340, 236);
  g.fillText('4700µF  35V', 340, 355);
  g.restore();

  return finalizeTex(c, { color: true, anisotropy });
}

// 15. Tampa de alumínio com vinco de segurança (K-vent) do capacitor eletrolítico
export function createCapTopVentTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(256, 256);
  const gr = g.createRadialGradient(128, 128, 12, 128, 128, 128);
  gr.addColorStop(0, '#e2e6eb');
  gr.addColorStop(0.82, '#c8cfd7');
  gr.addColorStop(0.86, '#121d2f');
  gr.addColorStop(1, '#121d2f');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);

  // Vinco K / cruz de alívio de pressão
  g.strokeStyle = 'rgba(55, 62, 72, 0.55)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(64, 128); g.lineTo(192, 128);
  g.moveTo(128, 64); g.lineTo(128, 192);
  g.stroke();

  return finalizeTex(c, { color: true, anisotropy });
}

// 16. Chapa metálica perfurada ("colmeia") + adesivo da Fonte Chaveada 12 V 10 A
export function createPSUHoneycombTexture(anisotropy = 8) {
  const [c, g] = makeCanvas(1024, 720);
  const gr = g.createLinearGradient(0, 0, 1024, 720);
  gr.addColorStop(0, '#d2d7dd');
  gr.addColorStop(0.5, '#c2c8d0');
  gr.addColorStop(1, '#b4bbc4');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 720);

  // Grade colmeia hexagonal de ventilação (esquerda e centro)
  const r = 13;
  const dx = r * 2.55, dy = r * 2.25;
  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 22; col++) {
      const cx = 62 + col * dx + (row % 2 ? dx / 2 : 0);
      const cy = 62 + row * dy;
      if (cx > 680 && cy > 150 && cy < 560) continue; // área do adesivo técnico
      if (cx > 960 || cy > 660) continue;
      g.fillStyle = '#1b1f26';
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 1.5;
      g.stroke();
    }
  }

  // Etiqueta técnica colada na tampa
  g.fillStyle = '#f5f7fa';
  g.fillRect(690, 175, 290, 360);
  g.strokeStyle = '#202630';
  g.lineWidth = 4;
  g.strokeRect(690, 175, 290, 360);
  g.fillStyle = '#d9480f';
  g.fillRect(690, 175, 290, 62);
  g.fillStyle = '#ffffff';
  g.font = '700 30px "IBM Plex Sans", sans-serif';
  g.textAlign = 'center';
  g.fillText('S-120-12', 835, 217);

  g.fillStyle = '#1a1e26';
  g.textAlign = 'left';
  g.font = '700 22px "JetBrains Mono", monospace';
  g.fillText('SWITCHING PSU', 710, 276);
  g.font = '600 20px "JetBrains Mono", monospace';
  g.fillText('IN:  110/220V AC', 710, 326);
  g.fillText('OUT: 12V DC  10A', 710, 362);
  g.fillText('PWR: 120W MAX', 710, 398);
  g.fillStyle = '#1e7e34';
  g.font = '700 19px "JetBrains Mono", monospace';
  g.fillText('OCP / SCP PROT.', 710, 444);
  g.fillStyle = '#4a5568';
  g.font = '600 18px "JetBrains Mono", monospace';
  g.fillText('L  N  ⏚  −V  +V', 710, 502);

  return finalizeTex(c, { color: true, anisotropy });
}
