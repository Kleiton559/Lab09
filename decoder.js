/** Tabela de instruções suportadas e descodificação (sem efeitos secundários). */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const hx = (v, n) => v.toString(16).toUpperCase().padStart(n, '0');

  class UnsupportedOpcodeError extends Error {
    constructor(address, opcode) {
      super(`Opcode não suportado ${hx(opcode, 2)}h no endereço ${hx(address, 4)}h: esta instrução não faz parte do subconjunto do emulador parcial do Intel 8080.`);
      this.name = 'UnsupportedOpcodeError';
      this.address = address;
      this.opcode = opcode;
    }
  }

  const PAIRS = ['BC', 'DE', 'HL', 'SP'];

  function buildTable() {
    const t = new Array(256).fill(undefined);
    const put = (d) => { t[d.opcode] = d; };
    put({ opcode: 0x00, mnemonic: 'NOP', size: 1 });
    put({ opcode: 0x76, mnemonic: 'HLT', size: 1 }); // 76h é HLT, não MOV M,M
    for (let r = 0; r < 8; r++) {
      put({ opcode: 0x04 | (r << 3), mnemonic: 'INR', size: 1, dst: r });
      put({ opcode: 0x05 | (r << 3), mnemonic: 'DCR', size: 1, dst: r });
      put({ opcode: 0x06 | (r << 3), mnemonic: 'MVI', size: 2, dst: r });
      put({ opcode: 0x80 | r, mnemonic: 'ADD', size: 1, src: r });
      put({ opcode: 0x90 | r, mnemonic: 'SUB', size: 1, src: r });
      for (let s = 0; s < 8; s++) {
        const op = 0x40 | (r << 3) | s;
        if (op !== 0x76) put({ opcode: op, mnemonic: 'MOV', size: 1, dst: r, src: s });
      }
    }
    PAIRS.forEach((p, i) => put({ opcode: 0x01 | (i << 4), mnemonic: 'LXI', size: 3, pair: p }));
    put({ opcode: 0x32, mnemonic: 'STA', size: 3 });
    put({ opcode: 0x3a, mnemonic: 'LDA', size: 3 });
    put({ opcode: 0xc6, mnemonic: 'ADI', size: 2 });
    put({ opcode: 0xd6, mnemonic: 'SUI', size: 2 });
    put({ opcode: 0xc3, mnemonic: 'JMP', size: 3 });
    put({ opcode: 0xc2, mnemonic: 'JNZ', size: 3 });
    put({ opcode: 0xca, mnemonic: 'JZ', size: 3 });
    return t;
  }
  const TABLE = buildTable();

  const lookup = (opcode) => TABLE[opcode & 0xff];

  /** Lança UnsupportedOpcodeError se o opcode não for suportado. */
  function decodeAt(memory, address) {
    const opcode = memory.read8(address);
    const def = lookup(opcode);
    if (!def) throw new UnsupportedOpcodeError(address, opcode);
    const bytes = memory.dump(address, def.size);
    const operand = def.size === 2 ? bytes[1] : def.size === 3 ? (bytes[2] << 8) | bytes[1] : 0;
    return { def, address, bytes, operand };
  }

  A.UnsupportedOpcodeError = UnsupportedOpcodeError;
  A.lookup = lookup;
  A.decodeAt = decodeAt;
})();
