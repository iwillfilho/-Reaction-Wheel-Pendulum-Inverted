# Log de bancada — 02/12/2026

Black Pill STM32F411 na protoboard, ligada ao notebook pelo USB-C, ST-Link V2 no SWD (só SWDIO, SWCLK e GND).
Firmware deste repositório, lei LQR, telemetria a 200 Hz pela porta serial virtual (`/dev/ttyACM0`).

## Resumo

| Item | Resultado |
|---|---|
| Firmware gravado | ✅ pelo ST-Link (`Verified OK`); o DFU apagou a memória mas falhou na escrita (`LIBUSB_ERROR_IO`) |
| Processador rodando | ✅ laço principal (`main`, `tele_get_line`), sem falha registrada (CFSR = 0) |
| Serial USB | ✅ depois da correção no firmware (abaixo); antes ficava muda |
| Cristal de 25 MHz | ✅ |
| Medida da tensão da fonte (PA4) | ✅ funcionando depois de colocar o R2; lê **15,8–15,9 V** (falta conferir com multímetro) |
| Motor pelo IBT-2 | ✅ girou nos dois sentidos com `m 20` e `m -20`, sem falha |
| MPU6050 | ❌ não responde (`WHO_AM_I=0x00`), ainda não ligado |
| Encoder (sensores ópticos) | ❌ ainda não ligado (contagem 0) |

## 1. Serial USB muda — causa e correção

**Sintoma:** a placa aparecia no notebook como "Pendulo roda de reacao" (`0483:5740`, `/dev/ttyACM0`), aceitava os comandos, mas não respondia nada.

**Diagnóstico pelo ST-Link** (variáveis lidas na placa em funcionamento):

| Variável | Valor | Significado |
|---|---|---|
| `usb_ok` | 1 | USB iniciado |
| `usb_dev.dev_state` | 3 | configurado pelo notebook |
| `tx_head` / `tx_tail` | 2045 / 0 | fila de envio cheia (2048 bytes) e nunca enviada |
| `tx_sending` | 0 | nenhum envio em andamento |

**Causa:** na partida, o firmware escreve o cabeçalho e a telemetria antes de o notebook configurar o USB, e a fila enche. O `tele_printf` só disparava o envio quando conseguia colocar a mensagem na fila; com a fila cheia, nunca disparava e a placa ficava muda.

**Correção** em `firmware/src/telemetry.c`:

```diff
 void tele_printf(const char *fmt, ...)
 {
-    char tmp[160];
+    char tmp[400];   /* cabe o maior bloco da ajuda (print_help) */
 ...
         tx_head += (uint32_t)n;
-        tx_kick();
     }
+    /* Dispara o envio mesmo quando a mensagem não coube: antes de o PC
+       configurar o USB a fila enche e, sem este chute, nunca mais esvazia. */
+    tx_kick();
     __enable_irq();
 }
```

O aumento de `tmp` de 160 para 400 caracteres corrige a ajuda (`?`), que saía cortada.

Depois da correção: 17 KB recebidos em 2,7 s, 200 linhas de telemetria por segundo, `cfg`, `diag` e `?` respondendo.

Observação: logo depois de a placa reiniciar, o primeiro comando às vezes volta como ajuda (chega lixo antes dele). Basta mandar de novo.

## 2. Configuração da placa (`cfg`)

```
# K1=-248.905 K2=-25.849 K3=-0.245 imax=10.000 A
# trim=0.000 graus  trimg=-108.704 e-6  corte=20.000 graus  wmax=209.400 rad/s
# sinais: motor=1 enc=1 giro=1 ang=1  telemetria a cada 5 ms
# lei do equilibrio: LQR
```

Os ganhos são os mesmos da simulação.

## 3. Medida da tensão da fonte (divisor no PA4)

| Situação | Leitura `vbus` | Explicação |
|---|---|---|
| Fonte desligada, divisor incompleto | 1,97 V (variando) | pino flutuando |
| Fonte ligada, **sem o R2** (2,2 kΩ) | **18,30 V fixo** | fundo de escala: o R1 jogava os 12 V no pino A4, limitado a 3,3 V |
| R2 colocado, fonte sem chegar ao divisor | 0,23 V | 12 V não chegavam ao nó do A4 |
| Divisor completo, fonte ligada | **15,80–15,93 V** | funcionando |

Ligação certa: B+ → R1 10 kΩ → fio de medida (T22) → nó do A4 → R2 2,2 kΩ → trilho −; jumper (T7) do nó do A4 até a fileira do A4, com C1 100 nF ao trilho −. Com 12 V, o A4 recebe ≈ 2,16 V e o firmware lê ≈ 12 V.

Cores (5 faixas): 10 kΩ = marrom · preto · preto · vermelho · marrom; 2,2 kΩ = vermelho · vermelho · preto · marrom · marrom. O resistor de 10 kΩ tem marrom nas duas pontas e, lido ao contrário, parece 120 Ω.

`diag` atual:

```
# relogio: cristal 25 MHz  MPU6050 WHO_AM_I=0x00 erros_i2c=...  periodos_perdidos=0
# acel[g]  x=0.000 y=0.000 z=0.000
# giro[rad/s] x=0.000 y=0.000 z=0.000
# encoder=0  vbus=15.8xx V  estado=PARADO falha=nenhuma
```

## 4. Teste do motor (sem roda), malha aberta a 20 %

20 % da tensão ≈ 3,2 V no motor. Cada sentido por 2 s, com `s` (parar) entre eles. O teste só começa se a tensão lida estiver entre 9 e 16,5 V.

**Execução 1**

| Comando | Estado | Tensão no motor | `vbus` |
|---|---|---|---|
| `m 20` | MANUAL | 0 → +3,17 V | 15,80–15,86 V |
| `s` | PARADO | 0 | 15,82–15,87 V |
| `m -20` | MANUAL | −3,17 V | 15,81–15,87 V |
| `s` | PARADO | 0 | 15,83–15,89 V |

**Execução 2**

| Comando | Estado | Tensão no motor | `vbus` |
|---|---|---|---|
| leitura antes | PARADO | 0 | 15,88–15,93 V |
| `m 20` | MANUAL | +3,17 a +3,18 V | 15,86–15,92 V |
| `s` | PARADO | 0 | 15,88–15,93 V |
| `m -20` | MANUAL | −3,18 V | 15,86–15,91 V |
| `s` | PARADO | 0 | 15,89–15,93 V |

Resultado: **o motor girou nos dois sentidos** (conferido visualmente), nenhuma falha. Encoder ainda sem ligar, então a velocidade da roda não foi medida.

## Pendências

1. **Conferir os 15,8–15,9 V com o multímetro** entre B+ e o trilho −. Se a fonte estiver mesmo nisso, ajustar para 12,0 V: a frenagem passaria do limite de 16,5 V (falha 5). Se o multímetro der ≈ 12 V, medir R1 e R2 (a proporção do divisor estaria errada).
2. **Tirar a corrente do motor da protoboard:** fonte direto nos bornes B+/B− do IBT-2, capacitores soldados nesses fios. Na protoboard ficam só o fio de medida (T22) e o GND do conector do IBT-2 (T21). Os contatos da protoboard aguentam ~1 A; o motor passa de 10 A na partida.
3. **Ligar o MPU6050** (T9–T12) e conferir `WHO_AM_I=0x68` no `diag`.
4. **Ligar os sensores ópticos** (T13–T16), repetir o `m 20` e conferir 160 contagens por volta e o sentido do encoder.
5. **Gravação:** usar o ST-Link (`pio run -e blackpill_f411ce -t upload`); o DFU falhou na escrita nesta placa.
