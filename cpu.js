/** CPU Intel 8080 (subconjunto). Não depende do DOM. */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});

  class CpuHaltedError extends Error {
    constructor() {
      super('A CPU está em HALTED: use RESET para voltar a executar instruções.');
      this.name = 'CpuHaltedError';
    }
  }

  class CPU {
    constructor(memory) {
      this.memory = memory || new A.Memory();
      this.registers = new A.Registers();
      this.halted = false;
    }
    get flags() { return this.registers.flags; }

    /** Lê um registo de 8 bits; M devolve Memória[HL]. */
    getReg(code) {
      return code === A.REG.M ? this.memory.read(this.registers.hl) : this.registers.get8(code);
    }
    setReg(code, value) {
      if (code === A.REG.M) this.memory.write(this.registers.hl, value & 0xff);
      else this.registers.set8(code, value);
    }

    /** RESET: PC=0000h e sai de HALTED. Preserva memória, restantes registos e flags. */
    reset() { this.registers.pc = 0; this.halted = false; }

    /** Registos, flags, PC e SP a zero; sai de HALTED. (A memória é limpa pelo Emulator.) */
    initialize() { this.registers.clear(); this.halted = false; }

    snapshot() {
      const r = this.registers;
      return { A: r.a, B: r.b, C: r.c, D: r.d, E: r.e, H: r.h, L: r.l, PC: r.pc, SP: r.sp, flags: r.flags.snapshot() };
    }

    /**
     * Executa exatamente UMA instrução: Fetch → Decode → Execute → Update.
     * Lança UnsupportedOpcodeError (sem alterar o estado) ou CpuHaltedError.
     */
    step() {
      if (this.halted) throw new CpuHaltedError();
      const pcBefore = this.registers.pc;

      // Fetch + Decode: sem efeitos secundários
      const ins = A.decodeAt(this.memory, pcBefore);
      const text = A.disassemble(this.memory, pcBefore);
      const before = this.snapshot();

      // Execute + Update
      let outcome = { description: '' };
      const memoryChanges = this.memory.recordWrites(() => {
        this.registers.pc = pcBefore + ins.def.size; // PC avança o tamanho da instrução
        outcome = A.execute(this, ins);              // saltos tomados sobrescrevem o PC
      });
      const after = this.snapshot();

      return {
        address: pcBefore, opcode: ins.bytes[0], bytes: ins.bytes, size: ins.def.size,
        mnemonic: text.mnemonic, operands: text.operands, text: text.text,
        description: outcome.description, pcBefore, pcAfter: after.PC,
        registerChanges: diffRegisters(before, after),
        flagChanges: A.FLAG_NAMES.filter((k) => before.flags[k] !== after.flags[k])
          .map((k) => ({ name: k, before: before.flags[k], after: after.flags[k] })),
        memoryChanges, branchTaken: outcome.branchTaken, halted: this.halted,
      };
    }
  }

  function diffRegisters(a, b) {
    const out = [];
    for (const k of ['A', 'B', 'C', 'D', 'E', 'H', 'L', 'SP']) {
      if (a[k] !== b[k]) out.push({ name: k, before: a[k], after: b[k] });
    }
    return out;
  }

  A.CPU = CPU;
  A.CpuHaltedError = CpuHaltedError;
})();
