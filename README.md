# Altair 8800 — Emulador Web didático (Intel 8080 parcial)

Aplicação Web para o laboratório **“Emulação do Altair 8800 numa aplicação Web”**, feita só com **HTML + CSS + JavaScript puro** (sem frameworks, sem build, sem dependências). Emula, de forma **parcial e didática**, um subconjunto do Intel 8080 com um painel frontal interativo. Tudo corre no navegador.

> Não é uma emulação completa do Intel 8080: só o subconjunto listado abaixo está implementado.

## Executar
Abra `index.html` no navegador (duplo clique; scripts clássicos, não precisa de servidor).
Opcional: `npx serve .` ou `python3 -m http.server`.

## Testes
```bash
npm test      # Node >= 18, usa node:test (sem instalar nada)
```
Os testes carregam os mesmos ficheiros `js/core`, `js/panel` e `js/programs.js` usados pelo navegador.

## Estrutura
```
index.html
css/styles.css
js/core/    utils, memory, flags, registers, alu, decoder, disassembler,
            executor, cpu (step), emulator (estados, RUN em lotes, histórico)
js/panel/   front-panel-controller.js  (EXAMINE, DEPOSIT, RUN, STOP, STEP, RESET, Inicializar)
js/programs.js   três programas de demonstração + verificação dos resultados esperados
js/ui/ui.js      ligação ao DOM (apresentação; sem lógica de instruções)
tests/      node:test
```
Os módulos são scripts clássicos que se registam em `globalThis.Altair`. O núcleo não toca no DOM. A lógica das instruções vive só em `executor.js`. `CPU.step()` executa uma instrução (Fetch → Decode → Execute → Update) e devolve instrução, bytes, descrição, alterações de registos/flags/memória e PC antes/depois. O RUN corre em lotes de 2000 instruções por `setTimeout`, sem bloquear o navegador; não é usado `eval()`.

## Instruções suportadas
NOP, HLT, MOV, MVI, LXI (BC, DE, HL, SP), LDA, STA, ADD, ADI, SUB, SUI, INR, DCR, JMP, JZ, JNZ — com operandos A, B, C, D, E, H, L e M (=[HL]). `76h` é HLT (não MOV M,M). Outros opcodes geram um erro controlado (estado ERROR com endereço, opcode e mensagem). Não há instruções 8085.

## Flags (decisões técnicas)
- **ADD/ADI**: CY = carry do bit 7; AC = carry do bit 3→4.
- **SUB/SUI**: `A + ~op + 1`; **CY = borrow** (A < op); AC = carry do bit 3 dessa soma (AC=1 se `A&0F >= op&0F`; `SUB A` deixa AC=1, como no 8080).
- **INR/DCR**: atualizam S, Z, P, AC; **preservam CY**.
- **MOV, MVI, LXI, LDA, STA, saltos, NOP**: não alteram flags. P = paridade par do resultado de 8 bits.

## Estados e comandos
Estados: `RUNNING`, `PAUSED`, `HALTED`, `ERROR`.
- **EXAMINE / EXAMINE NEXT / DEPOSIT / DEPOSIT NEXT** usam o *endereço de inspeção* (independente do PC); “NEXT” incrementa primeiro; DEPOSIT usa os 8 interruptores inferiores.
- **RUN** não retoma HALTED/ERROR; **STOP** pausa preservando o estado; **SINGLE STEP** só em pausa.
- **RESET**: PC=0000h, sai de HALTED/ERROR, endereço de inspeção=0, pausa; preserva memória, registos e flags.
- **Inicializar máquina**: apaga memória, registos, flags, PC e SP.
- Durante RUN, edição/inspeção/carregamento ficam desativados; STOP, RESET e Inicializar continuam disponíveis.
- **Hex Loader**: endereço inicial + bytes hex (validação 00–FF); opção “PC = endereço inicial” (EXAMINE não altera o PC, ao contrário do Altair original).
- Acessibilidade: LEDs e interruptores com valores textuais (0/1, ON/OFF); teclado com Tab, ← → e Espaço/Enter.

## Programas de demonstração
| | Bytes | Resultado esperado |
|---|---|---|
| A — somar | `3E 05 06 03 80 32 80 00 76` | A=08h, B=03h, [0080h]=08h, HALTED, PC=0009h |
| B — salto condicional | `06 05 05 C2 02 00 78 32 80 00 76` | B=A=[0080h]=00h, Z=1, PC=000Bh, 5×DCR, último JNZ não tomado |
| C — limite 8 bits | `3E FF C6 01 76` | A=00h, CY=Z=P=AC=1, S=0 |

## Limitações
Subconjunto de instruções apenas (sem pilha, CALL/RET, lógicas, I/O, interrupções); sem temporização por ciclos de relógio; os LEDs mostram o endereço de inspeção ou o PC e o conteúdo da memória nesse endereço, não o barramento real.
