const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


function runProgram(id) {
  const { emu, scheduler } = newEmulator();
  const panel = new FrontPanelController(emu);
  const prog = DEMO_PROGRAMS.find((p) => p.id === id);
  panel.loadProgram(0, prog.bytes, true);
  panel.reset();
  panel.run();
  scheduler.flush();
  return { emu, prog };
}

describe('Programas de demonstração (executados pelo núcleo)', () => {
  it('os bytes correspondem ao enunciado', () => {
    expect(DEMO_PROGRAMS[0].bytes).toEqual([0x3e, 0x05, 0x06, 0x03, 0x80, 0x32, 0x80, 0x00, 0x76]);
    expect(DEMO_PROGRAMS[1].bytes).toEqual([0x06, 0x05, 0x05, 0xc2, 0x02, 0x00, 0x78, 0x32, 0x80, 0x00, 0x76]);
  });
  it('a listagem assembly é coerente com os bytes', () => {
    for (const p of DEMO_PROGRAMS) {
      expect(p.assembly.flatMap((l) => l.bytes)).toEqual(p.bytes);
    }
  });
  it('Experiência A: A=08h, B=03h, [0080h]=08h, HALTED, PC=0009h', () => {
    const { emu } = runProgram('A');
    expect(emu.cpu.registers.a).toBe(8);
    expect(emu.cpu.registers.b).toBe(3);
    expect(emu.memory.read(0x80)).toBe(8);
    expect(emu.state).toBe('HALTED');
    expect(emu.cpu.registers.pc).toBe(9);
  });
  it('Experiência B: B=A=[0080h]=0, Z=1, PC=000Bh, 5×DCR, último JNZ não tomado', () => {
    const { emu } = runProgram('B');
    expect(emu.cpu.registers.b).toBe(0);
    expect(emu.cpu.registers.a).toBe(0);
    expect(emu.memory.read(0x80)).toBe(0);
    expect(emu.cpu.flags.z).toBe(true);
    expect(emu.cpu.registers.pc).toBe(0x0b);
    const h = emu.getHistory();
    expect(h.filter((x) => x.mnemonic === 'DCR')).toHaveLength(5);
    const jnz = h.filter((x) => x.mnemonic === 'JNZ');
    expect(jnz).toHaveLength(5);
    expect(jnz.filter((x) => x.branchTaken)).toHaveLength(4);
    expect(jnz[4].branchTaken).toBe(false);
  });
  it('Experiência C: A=00h, CY=Z=P=AC=1, S=0', () => {
    const { emu } = runProgram('C');
    expect(emu.cpu.registers.a).toBe(0);
    expect(emu.cpu.flags.snapshot()).toEqual({ S: false, Z: true, P: true, CY: true, AC: true });
    expect(emu.state).toBe('HALTED');
  });
  it('as verificações automáticas de cada programa passam depois de executar', () => {
    for (const id of ['A', 'B', 'C']) {
      const { emu, prog } = runProgram(id);
      const checks = prog.check(emu);
      expect(checks.filter((c) => !c.ok), `${id}: ${JSON.stringify(checks)}`).toEqual([]);
    }
  });
  it('passo a passo dá o mesmo resultado que RUN (Experiência B)', () => {
    const { emu } = newEmulator();
    const panel = new FrontPanelController(emu);
    panel.loadProgram(0, DEMO_PROGRAMS[1].bytes, true); panel.reset();
    let n = 0;
    while (emu.state === 'PAUSED' && n < 100) { panel.singleStep(); n++; }
    expect(emu.state).toBe('HALTED');
    expect(n).toBe(1 + 5 * 2 + 3); // MVI + 5×(DCR+JNZ) + MOV + STA + HLT
    expect(DEMO_PROGRAMS[1].check(emu).every((c) => c.ok)).toBe(true);
  });
});
