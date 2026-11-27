/**
 * Execução das instruções. Quando execute() é chamada, o PC já aponta para a instrução
 * seguinte; os saltos tomados só sobrescrevem o PC. Toda a lógica vive aqui (a UI nunca a duplica).
 */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const { asm8, asm16, hex16 } = A.util;
  const n = (c) => A.REG_NAMES[c];

  function execute(cpu, ins) {
    const { def, operand } = ins;
    const r = cpu.registers, f = r.flags;

    switch (def.mnemonic) {
      case 'NOP':
        return { description: 'Nenhuma operação.' };
      case 'HLT':
        cpu.halted = true; // PC já avançou; fica HALTED até RESET
        return { description: 'A CPU pára (HALTED). É necessário RESET para voltar a executar.' };
      case 'MOV': {
        const v = cpu.getReg(def.src);
        cpu.setReg(def.dst, v);
        return { description: `${n(def.dst)} ← ${n(def.src)} (${asm8(v)}). Flags inalteradas.` };
      }
      case 'MVI':
        cpu.setReg(def.dst, operand);
        return { description: `${n(def.dst)} ← ${asm8(operand)}. Flags inalteradas.` };
      case 'LXI':
        r.setPair(def.pair, operand);
        return { description: `${def.pair} ← ${asm16(operand)}. Flags inalteradas.` };
      case 'LDA': {
        const v = cpu.memory.read(operand);
        r.a = v;
        return { description: `A ← Memória[${asm16(operand)}] (${asm8(v)}). Flags inalteradas.` };
      }
      case 'STA':
        cpu.memory.write(operand, r.a);
        return { description: `Memória[${asm16(operand)}] ← A (${asm8(r.a)}). Flags inalteradas.` };
      case 'ADD': {
        const v = cpu.getReg(def.src), before = r.a;
        r.a = A.add8(f, before, v);
        return { description: `A ← A + ${n(def.src)} = ${asm8(before)} + ${asm8(v)} = ${asm8(r.a)}. Atualiza S,Z,P,CY,AC.` };
      }
      case 'ADI': {
        const before = r.a;
        r.a = A.add8(f, before, operand);
        return { description: `A ← A + ${asm8(operand)} = ${asm8(before)} + ${asm8(operand)} = ${asm8(r.a)}. Atualiza S,Z,P,CY,AC.` };
      }
      case 'SUB': {
        const v = cpu.getReg(def.src), before = r.a;
        r.a = A.sub8(f, before, v);
        return { description: `A ← A − ${n(def.src)} = ${asm8(before)} − ${asm8(v)} = ${asm8(r.a)}. Atualiza S,Z,P,CY(borrow),AC.` };
      }
      case 'SUI': {
        const before = r.a;
        r.a = A.sub8(f, before, operand);
        return { description: `A ← A − ${asm8(operand)} = ${asm8(before)} − ${asm8(operand)} = ${asm8(r.a)}. Atualiza S,Z,P,CY(borrow),AC.` };
      }
      case 'INR': {
        const res = A.inr8(f, cpu.getReg(def.dst));
        cpu.setReg(def.dst, res);
        return { description: `${n(def.dst)} ← ${n(def.dst)} + 1 = ${asm8(res)}. Atualiza S,Z,P,AC; CY preservado.` };
      }
      case 'DCR': {
        const res = A.dcr8(f, cpu.getReg(def.dst));
        cpu.setReg(def.dst, res);
        return { description: `${n(def.dst)} ← ${n(def.dst)} − 1 = ${asm8(res)}. Atualiza S,Z,P,AC; CY preservado.` };
      }
      case 'JMP':
        r.pc = operand;
        return { description: `PC ← ${asm16(operand)} (salto incondicional).`, branchTaken: true };
      case 'JZ':
      case 'JNZ': {
        const take = def.mnemonic === 'JZ' ? f.z : !f.z;
        const cond = def.mnemonic === 'JZ' ? 'Z=1' : 'Z=0';
        if (take) r.pc = operand;
        return {
          description: take
            ? `Condição ${cond} verdadeira: salto tomado, PC ← ${asm16(operand)}.`
            : `Condição ${cond} falsa: salto não tomado, PC segue para ${hex16(r.pc)}h.`,
          branchTaken: take,
        };
      }
      default:
        throw new Error(`Instrução sem implementação: ${def.mnemonic}`);
    }
  }

  A.execute = execute;
})();
