// Cabeçalho, rodapé e tema compartilhados por todas as páginas.
import '@fontsource/saira-semi-condensed/500.css';
import '@fontsource/saira-semi-condensed/600.css';
import '@fontsource/saira-semi-condensed/700.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/400-italic.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import './styles.css';
import './site.css';
import { SHEET_URL, TEAM } from './data.js';

const PAGES = [
  ['index.html', 'Início'],
  ['simulacao.html', 'Simulação'],
  ['bancada.html', 'Bancada'],
  ['ensaios.html', 'Ensaios'],
  ['modelagem.html', 'Modelagem'],
  ['cad.html', 'CAD 3D'],
  ['montagem.html', 'Montagem'],
  ['materiais.html', 'Materiais'],
];

// tema: segue o sistema até a pessoa escolher; a escolha fica no navegador
const THEME_KEY = 'rwip-tema';
function savedTheme() { try { return localStorage.getItem(THEME_KEY); } catch { return null; } }
function applyTheme(t) {
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
}
applyTheme(savedTheme());
const isDark = () => {
  const t = document.documentElement.getAttribute('data-theme');
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};

export function mountShell() {
  const here = (location.pathname.split('/').pop() || 'index.html');
  const header = document.createElement('header');
  header.className = 'top';
  header.innerHTML = `
  <div class="wrap">
    <a class="brand" href="index.html" aria-label="Início">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="22" r="2.2" fill="var(--ink)"/><line x1="14" y1="22" x2="14" y2="7" stroke="var(--ink)" stroke-width="2.2" stroke-linecap="round"/><circle cx="14" cy="7" r="5.2" fill="none" stroke="var(--accent)" stroke-width="2.2"/><circle cx="14" cy="7" r="1.4" fill="var(--accent)"/></svg>
      <span>RWP · roda de reação</span>
    </a>
    <nav class="nav" aria-label="Páginas">
      ${PAGES.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
    </nav>
    <button class="theme-btn" id="theme-btn" type="button" aria-label="Alternar tema claro/escuro"></button>
    <a class="sheet-btn" href="${SHEET_URL}" target="_blank" rel="noopener">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="1.5" width="12" height="13" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2 6h12M2 10h12M6.5 6v8.5" stroke="currentColor" stroke-width="1.3"/></svg>
      <span class="sheet-txt">Planilha ↗</span>
    </a>
    <button class="menu-btn" id="menu-btn" type="button" aria-label="Menu" aria-expanded="false">☰</button>
  </div>`;
  document.body.prepend(header);

  const footer = document.createElement('footer');
  footer.className = 'site';
  footer.innerHTML = `<div class="wrap"><span>Pêndulo invertido por roda de reação · Sistemas de Controle · 2026</span><span>${TEAM.join(' · ')}</span></div>`;
  document.body.append(footer);

  const btn = header.querySelector('#theme-btn');
  const paint = () => { btn.textContent = isDark() ? '☀' : '☾'; btn.title = isDark() ? 'Tema claro' : 'Tema escuro'; };
  paint();
  btn.addEventListener('click', () => {
    const t = isDark() ? 'light' : 'dark';
    applyTheme(t); try { localStorage.setItem(THEME_KEY, t); } catch { /* sem armazenamento */ }
    paint();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);

  const menu = header.querySelector('#menu-btn'), nav = header.querySelector('.nav');
  menu.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });
}

// utilidades comuns
export const $ = s => document.querySelector(s);
export const $$ = s => Array.from(document.querySelectorAll(s));
export const fmt = (v, d = 1) => (Object.is(v, -0) ? 0 : v).toFixed(d).replace('.', ',').replace('-', '−');
export const nf = (x, d = 1) => x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export function onThemeChange(fn) {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(fn, 30));
  new MutationObserver(() => setTimeout(fn, 30)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
export function toast(t) {
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t;
  document.body.appendChild(d); setTimeout(() => d.remove(), 4200);
}
