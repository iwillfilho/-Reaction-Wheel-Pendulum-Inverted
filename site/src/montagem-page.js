// Página de montagem: as três trilhas do guia de montagem física, com tempos e dependências.
import { mountShell, $ } from './shell.js';
import { TAREFAS } from './data.js';
mountShell();

const TRILHAS = [['mec', 'Mecânica', 'peças impressas, pivô, motor e roda'], ['ele', 'Elétrica', 'Black Pill na protoboard, chicotes e 12 V direto no IBT-2'], ['int', 'Integração', 'tudo junto, energizado e conferido']];
const hm = min => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}` : `${min} min`);
const soma = t => TAREFAS.filter(x => x.t === t).reduce((s, x) => s + x.min, 0);

const eletrica = ['M5', 'I1', 'I2', 'I3', 'I4'].reduce((s, id) => s + TAREFAS.find(x => x.id === id).min, soma('ele'));
$('#tr-resumo').innerHTML = `Somando a duração das tarefas: ${hm(soma('mec'))} na trilha mecânica, ${hm(soma('ele'))} na elétrica e ${hm(soma('int'))} na integração. Com cinco pessoas, as trilhas andam em paralelo e as tarefas independentes ficam com pessoas diferentes. A parte elétrica completa (M5, a trilha elétrica e I1 a I4) soma ${hm(eletrica)} na primeira vez e segue o <a href="/docs/parte_eletrica.html" target="_blank" rel="noopener">guia da parte elétrica</a>.`;
$('#tr-stats').innerHTML = TRILHAS.map(([t, n]) => `<div class="stat trilha-${t}"><span class="eyebrow">${n}</span><b class="big">${hm(soma(t))}</b><small>${TAREFAS.filter(x => x.t === t).length} tarefas · duração somada</small></div>`).join('');

$('#trilhas-grid').innerHTML = TRILHAS.map(([t, n, d]) => `<div class="trilha trilha-${t}"><header><h3>${n}</h3><p>${d}</p></header>` +
  TAREFAS.filter(x => x.t === t).map(x => `<article class="tarefa" id="${x.id}">
    <div class="tarefa-top"><b class="mono">${x.id}</b><span>${x.n}</span></div>
    <p>${x.obj}</p>
    <div class="tarefa-meta"><span>${x.p} ${x.p > 1 ? 'pessoas' : 'pessoa'}</span><span>${hm(x.min)}</span><span>${x.dep.length ? 'depois de ' + x.dep.map(d => `<a href="#${d}">${d}</a>`).join(', ') : 'começa a qualquer hora'}</span></div>
  </article>`).join('') + '</div>').join('');

const ACEITE = [
  'base presa na mesa; braço livre de batente a batente, com os fios',
  'roda gira livre e não bate; parafusos M8 apertados',
  'proteção de policarbonato no lugar, entre a roda e quem opera',
  'LED de PARADO ao ligar; diag sem erros; tensão do barramento a ±3 % do multímetro',
  '160 contagens por volta da roda; ±22–25° nos batentes',
  'motor nos dois sentidos no ensaio em malha aberta, sem erro de I2C',
  'invertendo m 45 / m −45, a porta USB continua respondendo e não aparece a falha 5',
  'toda inversão de sinal feita pela serial fixada em board.h e gravada',
];
$('#aceite-lista').innerHTML = ACEITE.map(t => `<div><span>${t}</span></div>`).join('');
