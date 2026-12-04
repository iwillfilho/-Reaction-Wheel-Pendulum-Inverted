# Log de bancada — 03/12/2026

Montagem completa na bancada: roda com os 12 conjuntos M8, MPU6050 no braço e sensores ópticos ligados.
Black Pill pelo USB-C, fonte ligada direto ao IBT-2, firmware deste repositório (lei LQR), telemetria a 200 Hz.

## Resumo

| Item | Resultado |
|---|---|
| Placa, telemetria, cristal, configuração | ✅ 200 linhas/s, cristal de 25 MHz, ganhos carregados |
| Motor pelo IBT-2 | ✅ `m 15` e `m 20` nos dois sentidos com a roda montada |
| Medida da fonte | ⚠️ 15,9 V em repouso; num dos ensaios a leitura subiu com a carga e deu **falha 5 (sobretensão)** |
| MPU6050 | ❌ não responde (`WHO_AM_I=0x00`, ~1000 erros de I2C por segundo), mesmo depois de soldar os fios |
| Encoder | ❌ a contagem só oscila entre 0 e −1 com a roda girando: um canal muda e o outro não |
| Gravação pelo ST-Link | ❌ `unable to connect to the target` (fiação do SWD a conferir); o comando `i2c` novo ainda não está na placa |

## 1. Ensaios do motor

Telemetria completa nos CSVs desta pasta (`t_pc` em segundos e a linha da serial).

| Ensaio | Comando | Fonte | Tensão no motor | Resultado |
|---|---|---|---|---|
| [motor_m15](2026-12-03_motor_m15.csv) | `m 15` e `m -15`, 2 s cada | 15,85–15,93 V | 2,39 V | ✅ MANUAL → PARADO nos dois sentidos, sem falha |
| [motor_m20](2026-12-03_motor_m20.csv) | `m 20` e `m -20`, 2 s cada | **14,3 → 18,3 V** | 2,9 → 3,3 V | ❌ falha 5 (sobretensão) em 0,6 s; o `m -20` falhou na hora |
| [motor_m20_b](2026-12-03_motor_m20_b.csv) | repetição do anterior | 15,87–15,96 V | 3,19 V | ✅ sem falha nos dois sentidos |

**Sobretensão do `motor_m20`, passo a passo:**

1. Antes do comando, a leitura estava em **14,4 V** (nos outros ensaios, 15,9 V).
2. Logo que o motor puxou corrente, a leitura subiu para 15,7–16,4 V e oscilou.
3. Em 16,5 V o firmware desarmou (falha 5) e cortou o motor.
4. Com o motor desligado, a leitura ficou no teto (18,3 V) por cerca de 5 s e depois desceu devagar, cerca de 1 V/s, até 13 V.

O mesmo comando repetido logo depois rodou limpo. Uma falha que aparece e some com o mesmo comando aponta para **mau contato**:
- no divisor de medida (R1, R2, C1, T7, T22 e trilho − da esquerda): sem o R2, a leitura vai ao teto de 18,3 V;
- ou na entrada de 12 V pela protoboard (borne e jumpers dos capacitores): a corrente do motor nesses contatos desloca o GND da medida.

A página `site/ensaios.html` tem o **Monitor da fonte** para achar o ponto: acompanha a tensão enquanto se mexe em cada ligação e marca em qual delas a leitura salta. Falta conferir com multímetro nos bornes B+/B− do IBT-2.

## 2. MPU6050

- O LED do módulo não acendia: os pinos VCC e GND estavam tortos e com mau contato (só acendia apertando).
- Os fios foram soldados direto no módulo e a continuidade de todas as ligações conferida com multímetro.
- Mesmo assim o `diag` continua com `WHO_AM_I=0x00`.

Para separar as causas foi criado o comando **`i2c`** no firmware (com o motor parado). Ele mostra:
- se o módulo puxa SCL e SDA para 3,3 V (módulo alimentado e ligado aos pinos certos);
- quem responde no barramento, com SCL/SDA na ordem normal e trocados (fios invertidos, endereço 0x69 com AD0 alto, chip compatível com outro WHO_AM_I).

Ele ainda não foi gravado, porque o ST-Link não conectou.

## 3. Encoder

Com a roda girada à mão por 40 s, a contagem ficou entre 0 e −1 e a rotação teve picos de ~130 rpm.
A placa conta as quatro bordas dos dois canais: se só um canal muda, cada borda soma +1 e a seguinte desconta −1.

Causas possíveis:
- segundo sensor desligado ou sem sinal: o pino fica em nível alto pelo pull-up;
- D0 na fileira errada (A15 = fileira 10, B3 = fileira 11, lado direito);
- os dois sensores alinhados em fase: o segundo precisa ficar ~1/4 de dente deslocado (~2,25° da roda), com os LEDs acendendo alternados.

**Importante:** sem o encoder, o corte de 2000 rpm do firmware não funciona. Até conferir o encoder, os ensaios ficam em até 25–35 %.

## 4. Segurança da montagem

| Ponto | Correção |
|---|---|
| Corrente do motor passando pela protoboard (capacitores e borne espetados, jumpers dupont) | Fonte direto no B+/B− do IBT-2 com fio grosso; capacitores nos fios B+/B− junto ao borne; na protoboard só o fio de medida (T22) |
| 12 V e 3,3 V na mesma protoboard | Mesmo item acima |
| Sem fusível e sem corte físico | Fusível de 10 A soldado em série no + com termo-retrátil; plugue da fonte ao alcance |
| Roda sem a proteção de policarbonato | Montar antes de passar de 20–35 %; óculos; trava-rosca nas porcas |
| IBT-2 solto na mesa, porcas e ferramentas por perto | Parafusar o IBT-2 na base e limpar a mesa |
| Os dois fios da fonte ao IBT-2 são pretos | Marcar o + de vermelho |
| Par do motor passando por cima da Black Pill e do MPU | Afastar e torcer; I2C curto e longe dele |
| Tensão dos capacitores | Conferir a etiqueta: precisa ser 25 V ou mais com a fonte em 16 V |

## 5. Rotação esperada no ensaio em malha aberta

Pelo modelo do site, com a roda montada:

| Fonte | Comando | Tensão no motor | Rotação final |
|---|---|---|---|
| 15,9 V | 25 % | 4,0 V | ~1250 rpm |
| 15,9 V | 35 % | 5,6 V | ~1790 rpm |
| 15,9 V | 45 % | 7,2 V | passa de 2000 rpm em 1,9 s |
| 12 V | 45 % | 5,4 V | ~1740 rpm |

O limite de 45 % do modo manual foi pensado para 12 V. Com a fonte em 15,9 V, deixar em 12 V resolve isso e a sobretensão no equilíbrio.

## Próximos passos

1. Medir a fonte com multímetro e, se possível, ajustar para 12 V.
2. Rodar o Monitor da fonte e corrigir o mau contato do divisor.
3. Conferir a fiação do ST-Link, gravar o firmware com o `i2c` e descobrir o problema do MPU6050.
4. Conferir os dois sensores ópticos (LED de cada um piscando alternado) e repetir o encoder à mão.
5. Tirar a potência da protoboard, colocar o fusível e montar a proteção da roda.
