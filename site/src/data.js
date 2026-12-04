// Dados do projeto compartilhados entre as páginas.
export const SHEET_ID = '1GNFS_jC1I57Oz0DR-SeLz0hqdDQ4-Dg0z4cuBziPvo8';
export const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?usp=sharing`;
export const SHEET_CSV = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Planilha1`;

export const TEAM = ['Kauã', 'Maria Vitória', 'Matheus', 'Pedro Henrique', 'Wilson'].sort((a, b) => a.localeCompare(b, 'pt-BR'));

// Cópia da planilha em 19/11/2026 (usada se o Google Sheets não responder).
// [componente, valor, frete, link, qtd, comprado por, status]
export const SHEET_SNAPSHOT_DATE = '19/11/2026';
export const SHEET_SNAPSHOT = [
  ['STM32 Nucleo-F401RE', '', '', '', '1', '', ''],
  ['Ponte H BTS7960 (módulo IBT-2)', 'R$ 41,99', '', '', '1', 'Maria Vitória', 'Comprado'],
  ['Motor 775, 12 V, 3000–5000 rpm', 'R$ 105,14', '', '', '1', 'Wilson', 'comprado'],
  ['Fonte 12 V ≥ 10 A (ou ATX usada)', '', '', '', '1', '', ''],
  ['Sensor óptico de fenda (LM393)', 'R$ 23,80', 'R$ 0,00', 'https://shopee.com.br/Sensor-Velocidade-M%C3%B3dulo-Encoder-Acoplador-%C3%93ptico-Arduino.-C%C3%B3digo-80--i.422097784.9443409619', '2', 'Pedro Henrique', 'Comprado'],
  ['Fusível 10 A retardado + porta-fusível', 'R$ 13,57', '', '', '1', 'Maria Vitória', ''],
  ['Botão de emergência DC ≥ 10 A', '', '', '', '1', '', ''],
  ['2 capacitores 4700 µF/35 V e 100 nF', '', '', '', '1', '', ''],
  ['Resistores (pull-down, divisor de tensão, pull-up I2C)', '', '', '', '1', '', ''],
  ['Parafuso M8 curto + porca + arruelas', 'R$ 36,00', '', '', '12', '', ''],
  ['Rolamento 608-ZZ', 'R$ 11,96', 'R$ 0,00', 'https://shopee.com.br/Kit-2-Rolamento-608-ZZ-Blindagem-Met%C3%A1lica-GBR-Original-i.1718468363.58204077779', '2', 'Pedro Henrique', 'Comprado'],
  ['Barra de aço 8 mm, 250 mm (SAE 1045 trefilada)', 'R$ 29,99', 'R$ 0,00', 'https://shopee.com.br/Barra-Trefilada-A%C3%A7o-Carbono-Redondo-8mm-SAE-1020-1045-h11-Eixo-Tarugo-Barra-Vergalhao-Haste-i.1542903595.58206219419', '1', 'Pedro Henrique', 'Comprado'],
  ['Insertos térmicos M3, parafusos M3', 'R$ 19,90', '', '', '', 'Maria Vitória', 'Comprado'],
  ['Filamento PETG (≈ 0,5 kg) e TPU (≈ 50 g)', '', '', '', '', '', ''],
  ['Placa de policarbonato 2–3 mm', '', '', '', '1', '', ''],
  ['Fios de silicone, conectores', '', '', '', '', '', ''],
  ['Colar de eixo SCC8 8-14-8', 'R$ 23,86', 'R$ 0,00', 'https://shopee.com.br/Colar-De-Eixo-Pe%C3%B4nia-1-Pe%C3%A7a-Anel-De-Limite-De-Travamento-Fixo-Tipo-Parafuso-De-Parada-De-Liga-De-Alum%C3%ADnio-6-30mm-De-i.191442009.49808779726', '2', 'Pedro Henrique', 'Comprado'],
  ['Termo-retrátil (kit 1,5, 2,5 e 3,5 mm)', 'R$ 12,90', 'R$ 0,00', 'https://shopee.com.br/Espaguete-tubo-termo-retr%C3%A1til-escolha-sua-medida-1-metro-i.378441440.23023398856', '1', 'Pedro Henrique', 'Comprado'],
  ['Cabo Mini-USB', '', '', '', '1', '', ''],
  ['Parafusos M4 curtos (fixação do motor)', '', '', '', '4', '', ''],
  ['Placa perfurada + bornes de parafuso', '', '', '', '1', '', ''],
  ['Fita isolante preta', '', '', '', '1', '', ''],
  ['Placa Borne Terminal Adaptador Arduino Nano V3 1 Unidade', 'R$ 24,90', '', '', '', 'Maria Vitória', 'Comprado'],
  ['Acelerômetro Giroscópio 3 Eixos Mpu6050 Mpu-6050 Gy-521', 'R$ 23,00', '', '', '', 'Maria Vitória', 'Comprado'],
  ['Cabos Fio Silicone Flexível 14awg 50cm Vermelho E 50cm Preto', 'R$ 17,00', '', '', '1', 'Maria Vitória', 'Comprado'],
  ['Analisador Lógico 8 Canais Usb Logic Analyzer 24mhz', 'R$ 75,00', '', '', '', 'Maria Vitória', 'Comprado'],
  ['Mini Flange Eixo 5mm Acoplamento Flange Eixo 5mm', 'R$ 41,88', '', '', '', 'Maria Vitória', 'Comprado'],
];

// Peças da cena 3D (simulação e CAD). "match" liga cada uma à linha da planilha de compras.
// Textos a partir de rwp/docs (compras, ligações, montagem) e do guia de montagem física.
export const PARTS = {
  roda: { name: 'Roda de reação (PETG)', group: 'Pêndulo', qty: '1', match: /PETG|filamento/i, spec: 'Ø 116 mm (132 mm com o anel dentado do encoder, 40 dentes), 12 conjuntos M8 a 48 mm do centro. Os parafusos dão a maior parte da inércia de giro.' },
  parafusos_m8: { name: 'Massas: 12 × M8 × 16 + porca + arruela', group: 'Pêndulo', qty: '12', match: /M8/i, spec: 'M8 × 16 exatos (mais compridos batem no braço). Conjuntos pesados e separados com ±0,5 g para balancear a roda.' },
  flange: { name: 'Mini flange para eixo de 5 mm', group: 'Pêndulo', qty: '1', match: /flange/i, spec: 'Prende a roda no eixo do motor com 4 M3 × 8. Parafusos de trava no lado plano do eixo, com trava-rosca.' },
  braco: { name: 'Braço (PETG)', group: 'Pêndulo', qty: '1', match: /PETG|filamento/i, spec: '96 mm do pivô ao eixo do motor. Tubo com dois 608-ZZ, rebaixo do motor, insertos do suporte dos sensores e do MPU6050, cauda que encosta nos batentes.' },
  motor: { name: 'Motor 775, 12 V', group: 'Pêndulo', qty: '1', match: /motor 775|motor/i, spec: 'Preso no rebaixo do braço com 2 M4 × 8. Três capacitores de 100 nF soldados nos terminais cortam o ruído das escovas.' },
  rolamentos: { name: 'Rolamentos 608-ZZ', group: 'Pêndulo', qty: '2', match: /608/, spec: '8 × 22 × 7 mm, prensados nos dois assentos do tubo do braço.' },
  suporte_sensores: { name: 'Suporte dos sensores (PETG)', group: 'Pêndulo', qty: '1', match: /PETG|filamento/i, spec: 'Prateleira na frente do braço, embaixo da roda. Os rasgos ajustam a altura até o anel dentado passar no meio das fendas.' },
  sensores: { name: 'Encoder: 2 sensores ópticos de fenda (LM393)', group: 'Eletrônica', qty: '2', match: /LM393|fenda|óptico/i, spec: 'Defasados de 1¼ dente: sinais A/B em quadratura, 160 contagens por volta. TIM2 em modo encoder (PA15 e PB3).' },
  mpu6050: { name: 'MPU6050 (GY-521)', group: 'Eletrônica', qty: '1', match: /mpu.?6050|gy-521/i, spec: 'Atrás do braço, 48 mm acima do pivô, seta Y para o motor. I2C1 a 400 kHz (PB6/PB7). Filtro complementar dá o ângulo.' },
  barra: { name: 'Barra de 8 mm e colares SCC8', group: 'Base', qty: '1 + 2', match: /barra de aço|colar/i, spec: 'Barra cortada em 82 mm, travada nos suportes por 2 M3 × 12. Os colares seguram o braço no lugar sem frear os rolamentos.' },
  base: { name: 'Base (PETG)', group: 'Base', qty: '1', match: /PETG|filamento/i, spec: 'Suportes da barra, batentes a ±25°, postes da proteção e colunas da bandeja numa peça só. Presa na mesa por parafusos ou sargentos.' },
  almofadas: { name: 'Almofadas de TPU nos batentes', group: 'Base', qty: '2', match: /TPU/i, spec: 'Coladas nas faces inclinadas dos batentes; amortecem a cauda do braço a ±25°.' },
  protecao: { name: 'Proteção de policarbonato', group: 'Base', qty: '1', match: /policarbonato/i, spec: 'Placa de 230 × 230 mm entre a roda e quem opera, nas ranhuras dos postes, presa por 2 M3 × 16.' },
  bandeja: { name: 'Bandeja da eletrônica (PETG)', group: 'Base', qty: '1', match: /PETG|filamento/i, spec: 'Grade de furos M3 com passo de 10 mm sobre 4 colunas da base, com passagem central para os fios.' },
  blackpill: { name: 'WeAct Black Pill STM32F411CEU6', group: 'Eletrônica', qty: '1', match: /black ?pill|stm32|nucleo/i, spec: 'Cortex-M4F a 96 MHz, cristal de 25 MHz, laço de controle a 1 kHz. Fica na protoboard e vive do USB-C do notebook: o mesmo cabo alimenta e leva a telemetria a 200 Hz (porta serial virtual). O firmware é gravado pelo ST-Link.' },
  ibt2: { name: 'Ponte H BTS7960 (IBT-2)', group: 'Potência', qty: '1', match: /BTS7960|IBT/i, spec: 'PWM de 20 kHz em PB0/PB1, EN em PB10 com pull-down de 10 kΩ. Lógica em 3,3 V. Freio dinâmico ao falhar.' },
  barramento: { name: '2 × 4700 µF nos fios da fonte', group: 'Potência', qty: '2', match: /4700/i, spec: 'Soldados entre os fios B+ e B−, a até 5 cm dos bornes do IBT-2, com a faixa “−” no preto: seguram os picos quando o motor freia. O R1 de 10 kΩ, no mesmo trecho do B+, leva a medida dos 12 V à protoboard.' },
  protoboard: { name: 'Protoboard de 830 furos', group: 'Eletrônica', qty: '1', match: /protoboard|placa perfurada/i, spec: 'Recebe a Black Pill (USB-C para baixo), o divisor da tensão do barramento (R2 de 2,2 kΩ e C1 no A4), o pull-down do EN (R3 de 10 kΩ) e as 22 ligações T1 a T22.' },
  fonte: { name: 'Fonte chaveada 12 V ≥ 10 A (colmeia)', group: 'Potência', qty: '1', match: /fonte/i, spec: 'Fonte chaveada 12 V / 10 A (120 W) com proteção contra curto e sobrecarga, ligada direto nos bornes B+ e B− do IBT-2 por fios de silicone 14 AWG.' },
};

// Peças impressas (rwp/cad/stl). Massa prevista: cad/stl/massas.json.
export const PRINT = [
  { k: 'roda', n: 'Roda', q: 1, m: 'PETG', uso: 'volante de inércia com o anel dentado do encoder (40 dentes)', imp: 'face da frente na mesa · 4 perímetros · ≥ 60 %' },
  { k: 'braco', n: 'Braço', q: 1, m: 'PETG', uso: 'leva o motor, a roda, os sensores e o MPU6050; gira no pivô', imp: 'face da frente na mesa · 4 perímetros · 50 %' },
  { k: 'suporte_sensores', n: 'Suporte dos sensores', q: 1, m: 'PETG', uso: 'prateleira dos 2 sensores ópticos, embaixo da roda', imp: 'prateleira na mesa · 4 perímetros · 60 %' },
  { k: 'base', n: 'Base', q: 1, m: 'PETG', uso: 'suportes da barra, batentes, postes da proteção, colunas da bandeja', imp: 'fundo na mesa · 4 perímetros · 30 %' },
  { k: 'bandeja', n: 'Bandeja', q: 1, m: 'PETG', uso: 'placa com grade de furos M3 para a eletrônica', imp: 'deitada · 3 perímetros · 25 %' },
  { k: 'batente_tpu', n: 'Almofada de TPU', q: 2, m: 'TPU 95A', uso: 'amortece o braço nos batentes', imp: 'deitada · 100 % · 20–30 mm/s' },
];

// Fixadores (guia de montagem, tabela 2).
export const HARDWARE = [
  ['Inserto térmico M3', '16 + 2', '4 roda, 2 frente do braço, 2 trás do braço, 2 topo dos suportes da barra, 4 colunas da bandeja, 2 postes da proteção', 'M4'],
  ['M3 × 8', '8', '4 roda no flange; 4 bandeja nas colunas', 'M7, M9'],
  ['M3 × 10 + porca', '2 + 2', 'sensores ópticos na prateleira (porca por baixo)', 'M8'],
  ['M3 × 10', '2', 'suporte dos sensores no braço', 'M8'],
  ['M3 × 12', '2', 'MPU6050 no braço (com 2 espaçadores de 3 mm)', 'M8'],
  ['M3 × 12', '2', 'travas da barra, no topo dos suportes da base', 'M10'],
  ['M3 × 16', '2', 'proteção de policarbonato nos postes', 'I5'],
  ['M3 + porca + espaçador', '2 a 4', 'IBT-2 na bandeja (a protoboard vai colada pela fita do fundo)', 'I1'],
  ['M4 × 8', '2', 'motor no braço; mais compridos tocam o enrolamento', 'M6'],
  ['M8 × 16 + porca + arruela', '12 (de 14)', 'aro da roda; exatos 16 mm', 'M2, M7'],
];

// Lista de compras da versão simplificada da parte elétrica (guia da parte elétrica do grupo).
export const COMPRAS = [
  { g: 'Eletrônica', n: 'WeAct Black Pill STM32F411CEU6', q: '1', d: 'cristal de 25 MHz, botão KEY em PA0', re: /black ?pill/i },
  { g: 'Eletrônica', n: 'Cabo USB-C de dados', q: '1 + 1', d: 'alimenta e leva a telemetria; um de reserva', re: /usb-?c|cabo usb/i },
  { g: 'Eletrônica', n: 'ST-Link V2', q: '1', d: 'grava e depura o firmware pelo SWD (GND, DIO, CLK)', re: /st-?link/i },
  { g: 'Eletrônica', n: 'MPU6050 (GY-521)', q: '1', d: 'ângulo e velocidade do braço', re: /mpu.?6050|gy-521/i },
  { g: 'Eletrônica', n: 'Sensor óptico de fenda (LM393)', q: '2', d: 'encoder da roda em quadratura', re: /LM393|fenda/i },
  { g: 'Eletrônica', n: 'Protoboard de 830 furos', q: '1', d: 'Black Pill, divisor do barramento e pull-down do EN', re: /protoboard|placa perfurada/i },
  { g: 'Eletrônica', n: 'Jumpers macho-macho (≥ 10) e macho-fêmea (≥ 25)', q: '—', d: 'ligações da protoboard e chicotes', re: /jumper/i },
  { g: 'Potência', n: 'Ponte H BTS7960 (IBT-2)', q: '1', d: 'PWM de 20 kHz, freio dinâmico', re: /BTS7960|IBT/i },
  { g: 'Potência', n: 'Fonte chaveada 12 V ≥ 10 A, com proteção contra curto', q: '1', d: 'nunca ATX; sem fusível, é ela que protege os fios', re: /fonte/i },
  { g: 'Potência', n: 'Filtro de linha com chave', q: '1', d: 'o “desliga tudo” ao alcance de quem opera', re: /filtro de linha/i },
  { g: 'Potência', n: 'Capacitor eletrolítico 4700 µF / 25 V ou mais', q: '2 + 1', d: 'nos fios B+ e B−, junto ao IBT-2; um de reserva', re: /4700/ },
  { g: 'Potência', n: 'Capacitor cerâmico 100 nF', q: '6', d: '3 no motor, 1 no A4, 1 nos fios do IBT-2, 1 de reserva', re: /100 ?nF/i },
  { g: 'Potência', n: 'Resistores 10 kΩ (×2) e 2,2 kΩ (×1)', q: '3', d: 'R1 no fio B+, R2 no divisor, R3 pull-down do EN', re: /resistor/i },
  { g: 'Potência', n: 'Fio de silicone 14 AWG e fio 22–24 AWG', q: '—', d: 'potência e chicotes de sinal', re: /silicone|fio/i },
  { g: 'Mecânica', n: 'Motor 775, 12 V', q: '1', d: '', re: /motor 775|motor/i },
  { g: 'Mecânica', n: 'Mini flange para eixo de 5 mm', q: '1', d: 'com os parafusos de trava', re: /flange/i },
  { g: 'Mecânica', n: 'Rolamento 608-ZZ', q: '2', d: '', re: /608/ },
  { g: 'Mecânica', n: 'Barra de aço 8 mm × 250 mm', q: '1', d: 'cortada em 82 mm', re: /barra de aço/i },
  { g: 'Mecânica', n: 'Colar de eixo SCC8 (8-14-8)', q: '2', d: '', re: /SCC8|colar/i },
  { g: 'Mecânica', n: 'Parafuso M8 × 16 + porca + arruela', q: '14', d: '12 na roda e 2 de reserva', re: /M8/i },
  { g: 'Mecânica', n: 'Insertos térmicos M3, parafusos M3 e M4', q: 'kit', d: 'ver a tabela de fixadores', re: /inserto|M3/i },
  { g: 'Mecânica', n: 'Placa de policarbonato 2–3 mm', q: '1', d: '230 × 230 mm', re: /policarbonato/i },
  { g: 'Mecânica', n: 'Filamento PETG (~0,5 kg) e TPU (~50 g)', q: '—', d: 'as peças somam ~350 g de PETG', re: /PETG|filamento/i },
  { g: 'Consumíveis', n: 'Termo-retrátil, abraçadeiras, fita, trava-rosca médio, cola de contato', q: '—', d: '', re: /termo|trava-rosca|cola|fita/i },
];

// As ligações da versão simplificada (guia da parte elétrica): fora da protoboard e T1 a T22.
export const LIGACOES_FORA = [
  ['Fonte V+', 'borne B+ do IBT-2', '14 AWG vermelho, direto'],
  ['Fonte V−', 'borne B− do IBT-2', '14 AWG preto, direto'],
  ['2 × 4700 µF (+ 100 nF)', 'entre os fios B+ e B−, a até 5 cm dos bornes', 'perna longa no vermelho, faixa “−” no preto'],
  ['R1 10 kΩ', 'fio B+, junto dos capacitores', 'na outra perna, o fio de medida (T22)'],
  ['Motor + / −', 'IBT-2 M+ / M−', '14 AWG trançado; 3 × 100 nF no motor'],
  ['Black Pill USB-C', 'notebook', 'energia e telemetria'],
  ['ST-Link V2', 'conector SWD da Black Pill', 'GND, DIO e CLK; grava o firmware'],
];
export const LIGACOES = [
  ['Alimentação', 'T1', 'fileira do G (esquerda)', 'trilho − da esquerda'],
  ['Alimentação', 'T2', 'fileira do G (direita)', 'trilho − da direita'],
  ['Alimentação', 'T3', 'fileira do 3V3 (direita)', 'trilho + da direita (3V3)'],
  ['Alimentação', 'T4', 'trilho − da esquerda', 'trilho − da direita'],
  ['Componentes', 'T5', 'R3 10 kΩ: fileira do B10', 'trilho − da esquerda'],
  ['Componentes', 'T6', 'C1 100 nF: fileira do A4', 'trilho − da esquerda'],
  ['Componentes', 'T7', 'jumper: fileira do A4', 'nó do A4 (fileira 23 da esquerda)'],
  ['Componentes', 'T8', 'R2 2,2 kΩ: nó do A4', 'trilho − da esquerda'],
  ['MPU6050', 'T9', 'VCC', 'trilho + da direita (3V3)'],
  ['MPU6050', 'T10', 'GND', 'trilho − da direita'],
  ['MPU6050', 'T11', 'SCL', 'fileira do B6'],
  ['MPU6050', 'T12', 'SDA', 'fileira do B7'],
  ['Sensores', 'T13', 'VCC dos sensores A e B', 'trilho + da direita (3V3)'],
  ['Sensores', 'T14', 'GND dos sensores A e B', 'trilho − da direita'],
  ['Sensores', 'T15', 'D0 do sensor A', 'fileira do A15'],
  ['Sensores', 'T16', 'D0 do sensor B', 'fileira do B3'],
  ['IBT-2', 'T17', 'RPWM', 'fileira do B0'],
  ['IBT-2', 'T18', 'LPWM', 'fileira do B1'],
  ['IBT-2', 'T19', 'R_EN e L_EN', 'fileira do B10'],
  ['IBT-2', 'T20', 'VCC', 'fileira do 3V3 (esquerda)'],
  ['IBT-2', 'T21', 'GND', 'trilho − da esquerda'],
  ['Medida dos 12 V', 'T22', 'fio de medida do B+ (vem do R1)', 'nó do A4'],
];

// LED da placa e falhas do firmware (guia, apêndice B).
export const LED = [
  ['uma piscada curta por segundo', 'PARADO'], ['piscando rápido', 'CALIBRA (pêndulo parado)'], ['piscando médio', 'ARMADO (levar o braço à vertical)'],
  ['aceso', 'EQUILIBRA'], ['piscando a 5 Hz', 'MANUAL (ensaio do motor)'], ['N piscadas a cada 3 s', 'FALHA número N'],
];
export const FALHAS_TXT = [
  [1, 'inclinação', 'braço passou de 20° em EQUILIBRA'],
  [2, 'rotação da roda', 'roda acima de 2000 rpm por 0,1 s'],
  [3, 'MPU6050', 'sensor sem resposta por mais de 5 ms'],
  [4, 'sem tensão', 'barramento abaixo de 9 V por 50 ms (fonte fraca ou mau contato)'],
  [5, 'sobretensão', 'barramento acima de 16,5 V (energia da frenagem)'],
  [6, 'motor travado', 'corrente no limite por 1 s'],
];

// Tarefas do guia de montagem física (rwp/plano/montagem_fisica.pdf).
export const TAREFAS = [
  { id: 'M1', t: 'mec', n: 'Inspeção e teste de encaixe', p: 2, min: 40, dep: [], obj: 'Conferir que as peças compradas encaixam nas impressas antes de soldar, colar ou apertar qualquer coisa.' },
  { id: 'M2', t: 'mec', n: 'Pesar e medir antes de montar', p: 1, min: 50, dep: ['M1'], obj: 'Medir o que só dá para medir com as peças soltas; esses números entram no modelo e nos ganhos.' },
  { id: 'M3', t: 'mec', n: 'Cortar a barra e furar o policarbonato', p: 1, min: 50, dep: [], obj: 'Barra de 82 mm para o pivô e proteção de 230 × 230 mm com dois furos.' },
  { id: 'M4', t: 'mec', n: 'Insertos térmicos', p: 2, min: 30, dep: ['M2'], obj: '16 insertos M3 derretidos nos furos a ~220 °C, 0,2 mm abaixo da superfície.' },
  { id: 'M5', t: 'mec', n: 'Capacitores e chicote do motor', p: 1, min: 50, dep: [], obj: '3 capacitores de 100 nF contra o ruído das escovas e o par trançado de 14 AWG até o IBT-2.' },
  { id: 'M6', t: 'mec', n: 'Braço: rolamentos, motor e flange', p: 1, min: 50, dep: ['M4', 'M5'], obj: 'Rolamentos no tubo, motor no rebaixo, flange a ~2 mm do motor com trava-rosca.' },
  { id: 'M7', t: 'mec', n: 'Roda e balanceamento', p: 1, min: 50, dep: ['M6', 'M2'], obj: '12 conjuntos M8 em ordem cruzada, roda no flange e balanceamento por troca de parafusos.' },
  { id: 'M8', t: 'mec', n: 'Sensores ópticos e MPU6050 no braço', p: 1, min: 45, dep: ['M7'], obj: 'Anel dentado no meio das fendas; MPU6050 atrás do braço com a seta Y para o motor.' },
  { id: 'M9', t: 'mec', n: 'Base, almofadas e bandeja', p: 1, min: 40, dep: ['M4'], obj: 'Almofadas coladas nos batentes, base presa na mesa e bandeja nas colunas.' },
  { id: 'M10', t: 'mec', n: 'Pivô: o braço na base', p: 2, min: 30, dep: ['M3', 'M8', 'M9'], obj: 'Barra pelos suportes e rolamentos; braço livre de batente a batente, sem folga.' },
  { id: 'P', t: 'ele', n: 'Protoboard, fileira a fileira', p: 1, min: 35, dep: [], obj: 'Trilhos testados, alimentação (T1–T4), R3 no B10, C1 e R2 no nó do A4 (T5–T8); nada nas fileiras do 5V.' },
  { id: 'E1', t: 'ele', n: 'Black Pill: gravar e testar os módulos', p: 1, min: 90, dep: ['P'], obj: 'Firmware com telemetria pelo USB gravado pelo ST-Link; diag com cristal de 25 MHz; MPU6050 e os dois sensores respondendo.' },
  { id: 'E4', t: 'ele', n: 'Potência: fonte, IBT-2 e capacitores', p: 1, min: 60, dep: [], obj: 'Fonte direto no IBT-2 em 14 AWG; 2 × 4700 µF e o R1 soldados nos fios, junto dos bornes.' },
  { id: 'E5', t: 'ele', n: '12 V pela primeira vez, sem a Black Pill', p: 1, min: 20, dep: ['P', 'E4', 'E6'], obj: '≈ 12 V no B+, ≈ 2,16 V no nó do A4 e 0 V em todas as outras fileiras.' },
  { id: 'E6', t: 'ele', n: 'Chicotes de sinal', p: 1, min: 60, dep: ['P', 'M10'], obj: 'MPU6050 (T9–T12), sensores (T13–T16) e IBT-2 (T17–T21), com etiqueta T nas duas pontas.' },
  { id: 'I1', t: 'int', n: 'Eletrônica na bandeja e fiação', p: 2, min: 50, dep: ['M10', 'E5', 'E6'], obj: 'IBT-2 na bandeja, protoboard colada perto dela, chicotes com abraçadeira e laço folgado no pivô.' },
  { id: 'I2', t: 'int', n: 'Conferência antes de ligar', p: 2, min: 25, dep: ['I1'], obj: 'Uma pessoa lê, outra mede: sem curto, nada no 5V, faixas dos capacitores no fio preto, as 22 ligações riscadas.' },
  { id: 'I3', t: 'int', n: 'Primeira energização e sensores', p: 2, min: 60, dep: ['I2'], obj: 'USB-C primeiro, fonte depois; vbus conferido, eixos do MPU6050, ±22–25° nos batentes, 160 contagens por volta.' },
  { id: 'I4', t: 'int', n: 'Motor sem roda', p: 2, min: 45, dep: ['I3'], obj: 'Motor nos dois sentidos; invertendo m 45 / m −45 a porta USB continua respondendo e não aparece a falha 5.' },
  { id: 'I5', t: 'int', n: 'Proteção e aceite da montagem', p: 2, min: 20, dep: ['I4', 'M3'], obj: 'Policarbonato nos postes e lista de aceite completa.' },
  { id: 'I6', t: 'int', n: 'Massas no modelo e gravação final', p: 1, min: 20, dep: ['I5', 'M2'], obj: 'Massas medidas em sim/params.py, ganhos gerados de novo e firmware gravado.' },
];
