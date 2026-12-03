# Resumo do projeto — contexto para o grupo

Pêndulo invertido por roda de reação · Sistemas de Controle 2026 · atualizado em 02/12/2026

Este arquivo junta o que foi decidido, feito e testado até agora, para quem chegar no meio do caminho.

---

## ⚠️ Pontos de atenção (leia primeiro)

1. **Nada no pino 5V da Black Pill.** Ela vive do USB-C do notebook; toda a lógica (MPU6050, sensores, VCC do IBT-2) é 3,3 V.
2. **A corrente do motor não pode passar pela protoboard.** Os contatos aguentam ~1 A; o motor 775 passa de 10 A na partida e na frenagem. Fonte direto nos bornes **B+/B− do IBT-2**, com os 2 × 4700 µF soldados nesses fios. Na protoboard entram só o fio de medida (T22) e o GND do conector do IBT-2 (T21). Hoje os 12 V ainda passam por bornes encaixados na protoboard: corrigir antes de usar mais de 20 % ou montar a roda.
3. **Tensão lida de 15,8–15,9 V precisa ser conferida no multímetro** (B+ ↔ trilho −). Se for real, ajustar a fonte para 12,0 V: o limite de sobretensão do firmware é 16,5 V (falha 5) e a frenagem passa disso. Se o multímetro der ≈ 12 V, o divisor está com valores errados.
4. **Gravar pelo ST-Link, não pelo DFU.** Nesta placa o DFU apaga a memória e falha na escrita. Ligar só SWDIO, SWCLK e GND do ST-Link quando o USB-C estiver conectado (sem o fio 3.3V).
5. **Terra num ponto só:** a lógica encontra o B− apenas pelo T21 (GND do conector do IBT-2). Não ligar o V− da fonte de novo na protoboard.
6. **Capacitores de 4700 µF:** faixa "−" sempre no fio preto. Depois de desligar, medir < 1 V entre B+ e B− antes de mexer nos bornes.
7. **Ordem:** liga USB-C → depois fonte. Desliga fonte (chave do filtro de linha) → depois USB-C. Notebook na bateria nos testes com motor.
8. **Roda desmontada** nos testes de motor até tudo estar conferido; óculos sempre que o motor puder girar.
9. **A correção da serial USB** (`firmware/src/telemetry.c`) está no repositório a partir de 02/12. Firmware gravado antes disso deixa a placa muda na serial: grave de novo.

---

## 1. Qual projeto estamos seguindo

- **Repositório do grupo:** [github.com/iwillfilho/-Reaction-Wheel-Pendulum-Inverted](https://github.com/iwillfilho/-Reaction-Wheel-Pendulum-Inverted), este repositório (o trabalho de controle veio da branch `pid-lqi`). Pêndulo de **ângulo limitado (±25°, batentes com TPU)**: a mão leva o braço à vertical e o controle assume.
- Guias: `plano/montagem_fisica.pdf` (montagem física) e o **guia da parte elétrica** (`Parte elétrica do pêndulo.html`).
- A versão anterior (pêndulo de 180° com subida por energia) ficou guardada fora do repositório, só para consulta.

### Hardware
| Bloco | Peça |
|---|---|
| Controle | WeAct Black Pill STM32F411CEU6 (cristal 25 MHz), laço de 1 kHz |
| Potência | Ponte H BTS7960 (IBT-2), PWM 20 kHz |
| Motor | 775, 12 V, roda com 12 × M8 na borda |
| Sensores | MPU6050 (ângulo e velocidade do braço), 2 sensores ópticos LM393 (encoder da roda, 160 contagens/volta) |
| Fonte | 12 V ≥ 10 A, chaveada, com proteção contra curto (nunca ATX) |

---

## 2. Controle e simulação

- **Três leis no firmware e na simulação**, escolhidas pela serial com `lei lqr|lqi|pid` (fora do equilíbrio):
  - **LQR + auto-ajuste** (padrão): u = −K·[θ − trim, θ̇, ω], K = [−248,9; −25,85; −0,245]. O trim corrige devagar o viés de montagem do MPU6050.
  - **LQI:** acrescenta o ângulo da roda como 4º estado, então a roda tende a parar.
  - **PID:** malha do ângulo (polo triplo em −15 rad/s) + malha externa da roda.
- Proteções do firmware (falhas): 1 inclinação (> 20°), 2 roda > 2000 rpm, 3 MPU6050 sem resposta, 4 tensão < 9 V, 5 tensão > 16,5 V, 6 motor travado. Em falha, a ponte é desligada e o motor freia.
- Testes: **50 em Python** (`pytest sim/tests`) e **30 do firmware em C** (`pio test -e native`), todos passando.
- Valores físicos em `sim/params.py`. Depois de medir massas/motor na bancada: mudar `params.py` → `python -m sim.export_gains` → testes → gravar.

### Como a simulação funciona (site)
- Roda no navegador a 1 kHz: **planta não linear** (Euler-Lagrange + motor com indutância, RK4), **sensores** com ruído e atraso (MPU6050 3 ms, saída 1 ms, encoder com 160 contagens) e o **firmware traduzido linha a linha** do C (máquina de estados, proteções, 3 leis).
- O código JavaScript bate com a simulação em Python até 10⁻¹⁰. Ganhos calculados no próprio navegador (linearização, discretização, `dlqr`).
- Não reproduz folgas, flexão do braço, aquecimento do motor e variações entre peças: por isso a identificação na bancada.

---

## 3. Site de apresentação

- Fica fora deste repositório (Vite, `npm run dev`), com as páginas **Início, Simulação (3D), Modelagem, CAD, Montagem, Materiais**. Planilha de compras lida ao vivo do Google Sheets.
- Atualizado para a **versão simplificada da parte elétrica** (protoboard, USB-C, 12 V direto no IBT-2, tabela das 22 ligações, tarefas e regras de segurança novas). O guia da parte elétrica está linkado no Início, Montagem e Materiais.
- Os dados do CAD e do modelo do site são gerados a partir deste repositório.
- **Regra do site:** ele vai ser apresentado ao professor, então **não pode ter texto de coisa inacabada** ("fazer tal coisa", "o grupo decide", "perguntar ao professor"). Pendências ficam fora do site.

---

## 4. Parte elétrica (versão simplificada)

Sem buck, fusível, TVS, placa de proteção nem adaptador USB-serial. O filtro de linha com chave é o "desliga tudo".

### Pinos usados
| Black Pill | Liga em | Ligação |
|---|---|---|
| B0 (fileira 7 esq.) | IBT-2 RPWM | T17 |
| B1 (fileira 6 esq.) | IBT-2 LPWM | T18 |
| B10 (fileira 4 esq.) | IBT-2 R_EN + L_EN (+ R3 10 kΩ ao −) | T19 / T5 |
| 3V3 (fileira 3 esq.) | IBT-2 VCC | T20 |
| trilho − | IBT-2 GND (= B−) | T21 |
| A4 | divisor da tensão (nó do A4, fileira 23 esq.) | T7 / T22 |
| B6 / B7 | MPU6050 SCL / SDA | T11 / T12 |
| A15 / B3 | D0 dos sensores A / B | T15 / T16 |
| A11 / A12 | USB-C (telemetria e comandos) | — |

Fileiras contadas a partir do USB-C (para baixo). Lado esquerdo: 5V, G, 3V3, B10, B2, B1, B0…

### Divisor da tensão da fonte
```
B+ ── R1 10 kΩ (no fio, com termo-retrátil) ── T22 ──► nó do A4 ── R2 2,2 kΩ ──► trilho −
                                                          └── T7 ──► fileira do A4 ── C1 100 nF ──► trilho −
```
12 V × 2,2 / 12,2 ≈ 2,16 V no pino. Cores (5 faixas): **10 kΩ = marrom · preto · preto · vermelho · marrom**; **2,2 kΩ = vermelho · vermelho · preto · marrom · marrom**. O 10 kΩ tem marrom nas duas pontas: lido ao contrário parece 120 Ω.

### Motor
Fio vermelho no **M+**, preto no **M−** do IBT-2. Polaridade não importa: se girar ao contrário, inverter pela serial e fixar em `board.h`. 3 × 100 nF soldados no motor.

---

## 5. Firmware e ferramentas

- **PlatformIO** (`~/.local/bin/pio`), framework stm32cube (HAL). Ambientes em `firmware/platformio.ini`:
  - `blackpill_f411ce` → grava pelo **ST-Link** (usar este): `pio run -e blackpill_f411ce -t upload`
  - `blackpill_dfu` → grava por DFU (BOOT0 + NRST); falhou nesta placa
  - `native` → testes no PC: `pio test -e native`
- **Telemetria e comandos pelo USB-C** (porta serial virtual, `/dev/ttyACM0` no Linux, COMx no Windows), 200 Hz. Linha `D,t_ms,estado,falha,theta[mgrau],vel[mgrau/s],roda[0,1 rpm],u[mV],vbus[mV],trim[mgrau],encoder`.
- Comandos: `a` armar · `s` parar · `m <pct>` motor em malha aberta (−45 a 45 %) · `diag` · `cfg` · `?` · `lei lqr|lqi|pid` · `inv motor|enc|giro|ang` · `rate <n>` · `k1|k2|k3 <v>` · `imax <A>` · `trim` / `trimg` · `sinais`.
- Para acessar a placa sem `sudo` no Linux, instalar as regras udev do PlatformIO.

---

## 6. Histórico de problemas e o que resolveu

| Problema | Causa | Situação |
|---|---|---|
| Placa não rodava nenhum programa (novembro) | suspeita de hardware/BOOT0 | ✅ resolvido: em 02/12 a placa roda normalmente |
| DFU apaga e falha na escrita (`LIBUSB_ERROR_IO`) | instabilidade do DFU nesta placa | contornado: gravar pelo ST-Link |
| Placa aparece no USB mas não responde na serial | **bug no firmware:** a fila de envio enchia antes de o notebook configurar o USB e nunca mais era enviada | ✅ corrigido em `firmware/src/telemetry.c` |
| Ajuda (`?`) saía cortada | texto temporário de 160 caracteres | ✅ aumentado para 400 |
| Tensão lida travada em 18,3 V | faltava o R2 (2,2 kΩ) do divisor | ✅ R2 colocado |
| Tensão lida em 0,23 V | 12 V não chegavam ao nó do A4 | ✅ corrigido na fiação |
| Tensão lida em 15,8–15,9 V | fonte alta ou divisor com valor errado | ⏳ conferir no multímetro |
| Primeiro comando depois de reiniciar volta como ajuda | lixo na linha antes do primeiro comando | mandar o comando de novo |

---

## 7. Testes feitos em 02/12

- Firmware gravado e verificado pelo ST-Link; processador no laço principal, sem falha.
- Serial: 200 linhas de telemetria por segundo; `cfg`, `diag` e `?` respondendo.
- `diag`: cristal de 25 MHz ok; MPU6050 sem resposta (ainda não ligado); estado PARADO, sem falha.
- **Motor sem roda, 20 % (≈ 3,2 V), duas execuções:** `m 20` → `s` → `m -20` → `s`. Girou nos dois sentidos, sem falha; tensão lida estável em 15,8–15,9 V.

Detalhes, tabelas e o diff da correção: [`2026-12-02_log_bancada.md`](2026-12-02_log_bancada.md).

---

## 8. Próximos passos

1. Medir a tensão real da fonte (item 3 dos pontos de atenção) e ajustar para 12 V se preciso.
2. Passar os 12 V direto para os bornes do IBT-2 (tirar a corrente da protoboard).
3. Ligar o MPU6050 (T9–T12) → `diag` deve mostrar `WHO_AM_I=0x68` e os erros de I2C pararem.
4. Ligar os sensores ópticos (T13–T16) → repetir `m 20`, conferir 160 contagens por volta e o sentido (`inv enc` se precisar, e fixar em `board.h`).
5. Conferir eixos do MPU6050 e ±22–25° nos batentes.
6. Montar a roda, medir massas, atualizar `sim/params.py`, gerar ganhos de novo, gravar e seguir o roteiro de bancada (`docs/testes_bancada.md`) até o primeiro equilíbrio.
