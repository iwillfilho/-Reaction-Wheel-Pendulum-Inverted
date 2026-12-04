// Página inicial: resumo do projeto, com os números de public/dados/projeto.json.
import { mountShell, $, nf } from './shell.js';
import { TEAM, TAREFAS } from './data.js';
import { loadSheet, summary, brl } from './sheet.js';
mountShell();

$('#team').innerHTML = TEAM.map((n, i) => {
  const ini = n.split(' ').map(w => w[0]).slice(0, 2).join('');
  return `<div class="member"><div class="av" aria-hidden="true">${ini}</div><div><b>${n}</b></div><span>${String(i + 1).padStart(2, '0')} / ${String(TEAM.length).padStart(2, '0')}</span></div>`;
}).join('');

loadSheet().then(sh => {
  const s = summary(sh.rows);
  $('#h-bought').textContent = `${s.bought} de ${s.n}`;
  $('#h-prog').style.width = (s.bought / s.n * 100) + '%';
  $('#h-total').textContent = `${brl(s.total)} registrados · ${sh.live ? 'planilha ao vivo' : 'cópia de ' + sh.when}`;
});
const horas = TAREFAS.reduce((a, t) => a + t.min, 0) / 60;
$('#h-tar-t').textContent = `${nf(horas, 0)} h de trabalho em três trilhas: mecânica, elétrica e integração`;

fetch('/dados/projeto.json').then(r => r.json()).then(D => {
  const p = D.pendulo, L = D.leis;
  $('#figs').innerHTML = [
    ['1 kHz', 'laço de controle'], [nf(L.lqr.theta_max, 1) + '°', 'maior inclinação recuperável'],
    [nf(p.massa_total * 1000, 0) + ' g', 'pêndulo completo'], [nf(D.roda.r_ext * 2000, 0) + ' mm', 'roda com 12 × M8'],
    [nf(p.tau_max, 3) + ' N·m', 'torque máximo (10 A)'], ['3 leis', 'LQR · LQI · PID'],
  ].map(([b, s]) => `<div class="fig"><b>${b}</b><span>${s}</span></div>`).join('');
});
