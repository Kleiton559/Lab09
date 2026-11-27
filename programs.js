/** Os três programas de demonstração do enunciado + verificação dos resultados esperados. */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const { hex8, hex16 } = A.util;

  const chk = (label, ok, actual) => ({ label, ok, actual });
  const onoff = (b) => (b ? 'ativa' : 'inativa');
  const h8 = (v) => `${hex8(v)}h`;

  const DEMO_PROGRAMS = [
    {
      id: 'A',
      title: 'Experiência A — Somar dois valores',
      summary: '5 + 3 = 8, guardado em 0080h.',
      assembly: [
        { address: 0x0000, bytes: [0x3e, 0x05], text: 'MVI A,05h' },
        { address: 0x0002, bytes: [0x06, 0x03], text: 'MVI B,03h' },
        { address: 0x0004, bytes: [0x80], text: 'ADD B' },
        { address: 0x0005, bytes: [0x32, 0x80, 0x00], text: 'STA 0080h' },
        { address: 0x0008, bytes: [0x76], text: 'HLT' },
      ],
      bytes: [0x3e, 0x05, 0x06, 0x03, 0x80, 0x32, 0x80, 0x00, 0x76],
      check: (e) => [
        chk('A = 08h', e.cpu.registers.a === 0x08, h8(e.cpu.registers.a)),
        chk('B = 03h', e.cpu.registers.b === 0x03, h8(e.cpu.registers.b)),
        chk('Memória[0080h] = 08h', e.memory.read(0x80) === 0x08, h8(e.memory.read(0x80))),
        chk('CPU = HALTED', e.state === 'HALTED', e.state),
        chk('PC = 0009h', e.cpu.registers.pc === 0x0009, hex16(e.cpu.registers.pc) + 'h'),
      ],
    },
    {
      id: 'B',
      title: 'Experiência B — Salto condicional',
      summary: 'Ciclo que decrementa B até zero com JNZ.',
      assembly: [
        { address: 0x0000, bytes: [0x06, 0x05], text: 'MVI B,05h' },
        { address: 0x0002, bytes: [0x05], text: 'ciclo: DCR B' },
        { address: 0x0003, bytes: [0xc2, 0x02, 0x00], text: 'JNZ ciclo (0002h)' },
        { address: 0x0006, bytes: [0x78], text: 'MOV A,B' },
        { address: 0x0007, bytes: [0x32, 0x80, 0x00], text: 'STA 0080h' },
        { address: 0x000a, bytes: [0x76], text: 'HLT' },
      ],
      bytes: [0x06, 0x05, 0x05, 0xc2, 0x02, 0x00, 0x78, 0x32, 0x80, 0x00, 0x76],
      check: (e) => {
        const hist = e.getHistory();
        const dcr = hist.filter((h) => h.mnemonic === 'DCR').length;
        const jnz = hist.filter((h) => h.mnemonic === 'JNZ');
        const last = jnz[jnz.length - 1];
        return [
          chk('B = 00h', e.cpu.registers.b === 0, h8(e.cpu.registers.b)),
          chk('A = 00h', e.cpu.registers.a === 0, h8(e.cpu.registers.a)),
          chk('Memória[0080h] = 00h', e.memory.read(0x80) === 0, h8(e.memory.read(0x80))),
          chk('Z = ativa', e.cpu.flags.z, onoff(e.cpu.flags.z)),
          chk('PC = 000Bh', e.cpu.registers.pc === 0x000b, hex16(e.cpu.registers.pc) + 'h'),
          chk('5 execuções de DCR B', dcr === 5, String(dcr)),
          chk('Último JNZ não tomado', !!last && last.branchTaken === false, last ? (last.branchTaken ? 'tomado' : 'não tomado') : 'n/d'),
        ];
      },
    },
    {
      id: 'C',
      title: 'Experiência C — Limite de 8 bits',
      summary: 'FFh + 01h ultrapassa 8 bits: resultado 00h com carry.',
      assembly: [
        { address: 0x0000, bytes: [0x3e, 0xff], text: 'MVI A,FFh' },
        { address: 0x0002, bytes: [0xc6, 0x01], text: 'ADI 01h' },
        { address: 0x0004, bytes: [0x76], text: 'HLT' },
      ],
      bytes: [0x3e, 0xff, 0xc6, 0x01, 0x76],
      explanation:
        'FFh + 01h = 1 0000 0000b (9 bits). O registo A só guarda 8 bits (00h); o 9.º bit não se perde: fica na flag CY (carry). ' +
        'Z=1 porque os 8 bits guardados são zero; P=1 porque 0 bits a 1 é paridade par; S=0 porque o bit 7 do resultado é 0; ' +
        'AC=1 porque Fh + 1h = 10h, ou seja, há carry do bit 3 para o bit 4.',
      diagram:
        '   1111 1111   FFh\n + 0000 0001   01h\n ───────────\n 1 0000 0000   ← 9 bits\n ↑ └────┬───┘\n CY=1   A = 00h (8 bits)',
      check: (e) => {
        const f = e.cpu.flags;
        return [
          chk('A = 00h', e.cpu.registers.a === 0, h8(e.cpu.registers.a)),
          chk('CY = ativa', f.cy, onoff(f.cy)),
          chk('Z = ativa', f.z, onoff(f.z)),
          chk('P = ativa', f.p, onoff(f.p)),
          chk('AC = ativa', f.ac, onoff(f.ac)),
          chk('S = inativa', !f.s, onoff(f.s)),
        ];
      },
    },
  ];

  A.DEMO_PROGRAMS = DEMO_PROGRAMS;
})();
