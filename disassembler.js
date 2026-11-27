/** Representação textual das instruções (Instruction Inspector e histórico). */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const { asm8, asm16 } = A.util;
  const rn = (c) => A.REG_NAMES[c];

  function formatOperands(d) {
    const { def, operand } = d;
    switch (def.mnemonic) {
      case 'MOV': return `${rn(def.dst)},${rn(def.src)}`;
      case 'MVI': return `${rn(def.dst)},${asm8(operand)}`;
      case 'LXI': return `${def.pair},${asm16(operand)}`;
      case 'LDA': case 'STA': case 'JMP': case 'JZ': case 'JNZ': return asm16(operand);
      case 'ADI': case 'SUI': return asm8(operand);
      case 'ADD': case 'SUB': return rn(def.src);
      case 'INR': case 'DCR': return rn(def.dst);
      default: return '';
    }
  }

  /** Nunca lança: opcodes desconhecidos aparecem como não suportados. */
  function disassemble(memory, address) {
    try {
      const d = A.decodeAt(memory, address);
      const operands = formatOperands(d);
      return {
        address, opcode: d.bytes[0], bytes: d.bytes, mnemonic: d.def.mnemonic, operands,
        text: operands ? `${d.def.mnemonic} ${operands}` : d.def.mnemonic, size: d.def.size, supported: true,
      };
    } catch (e) {
      const op = memory.read8(address);
      return { address, opcode: op, bytes: [op], mnemonic: '???', operands: '', text: '??? (não suportada)', size: 1, supported: false };
    }
  }

  A.disassemble = disassemble;
})();
