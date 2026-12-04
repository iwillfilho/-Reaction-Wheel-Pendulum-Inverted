# Site do pêndulo de roda de reação

Site do projeto de Sistemas de Controle 2026 (Kauã, Maria Vitória, Matheus, Pedro Henrique, Wilson),
construído sobre este repositório ([README](../README.md)) e o guia de montagem física.

| Página | O que tem |
|---|---|
| `index.html` | Resumo, situação das compras (ao vivo) e números do projeto |
| `simulacao.html` | Bancada virtual a 1 kHz: planta não linear, sensores com ruído e atraso, o firmware da Black Pill (estados, falhas, LQR, LQI e PID) e o CAD em 3D |
| `bancada.html` | Bancada ao vivo: a Black Pill pelo USB-C no navegador (Web Serial, Chrome ou Edge), checagem dos módulos, teste do motor e do encoder, telemetria de 200 Hz em gráficos e no 3D, comandos e gravação em CSV. `bancada.html#sim` abre direto com o simulador no lugar da placa |
| `ensaios.html` | Roteiros de ensaio com a placa ou o simulador: demonstração do motor (normal e forte), motor em malha aberta, monitor da fonte para achar mau contato, encoder girado à mão, diagnóstico (`diag`, `cfg`, `i2c`) e equilíbrio com PID, LQR e LQI. Cada ensaio para o motor no fim e entra numa tabela de resultados com o CSV |
| `modelagem.html` | Euler-Lagrange, parâmetros a partir das medidas, linearização, motor, LQR, LQI, PID, comparação e roteiro de bancada |
| `cad.html` | Montagem do OpenSCAD peça por peça, pilha do pivô, peças impressas e fixadores |
| `montagem.html` | As 22 tarefas do guia de montagem física, segurança e aceite |
| `materiais.html` | Planilha do Google Sheets ao vivo, lista do projeto, componentes e pinagem |

## Rodar

A bancada e os ensaios conectam a placa pela Web Serial: Chrome, Edge ou Chromium, com a página em `localhost`.
Só uma página por vez usa a porta da placa.

```bash
cd site
npm install      # só na primeira vez
npm run dev      # http://localhost:5173
```

Para o grupo abrir pela rede local: `npm run rede`. Versão estática: `npm run build` (abra com `npm run preview`).

## De onde vêm os dados

Tudo sai do próprio repositório (a pasta acima de `site/`):

```bash
npm run dados
```

roda `cad-build/exportar.sh`, que:

- exporta do OpenSCAD uma STL por peça da montagem (`cad-build/rwp_partes.scad`, sem alterar o CAD do repositório);
- copia as STL de impressão, as vistas do CAD, o relatório e o guia de montagem;
- roda `cad-build/dados_rwp.py` com o Python do repositório (`.venv` na raiz) e gera `public/dados/projeto.json`:
  parâmetros de `sim/params.py`, ganhos das três leis, polos, curvas e robustez de `sim/lqr_design.py`, pinagem de `docs/ligacoes.md`.

Rode de novo sempre que o repositório mudar (parâmetros medidos, ganhos, CAD).

## Estrutura

```
site/
  *.html               páginas
  src/sim-core.js      porta de sim/params.py, sim/model.py, sim/controlador.py e firmware/lib/control (rwp_control.c)
  src/scene3d.js       cena 3D com as peças do CAD (simulação e CAD)
  src/sim-page.js, bancada-page.js, ensaios-page.js, model-page.js, cad-page.js, montagem-page.js, materials-page.js, home.js
  src/bancada-link.js  fontes da bancada ao vivo: placa (Web Serial) e simulador, no mesmo formato da telemetria
  src/strip.js         gráfico de faixa em tempo real
  src/data.js          planilha, componentes, compras, fixadores, LED/falhas, tarefas do guia
  src/shell.js, sheet.js, plot.js
  cad-build/           exportação do repositório para o site
  public/              STL, vistas, documentos e dados gerados
```

`src/sim-core.js` reproduz o Python do repositório: mesmos parâmetros e ganhos (diferença relativa < 1e-10)
e os mesmos resultados nos ensaios de comparação das leis.
