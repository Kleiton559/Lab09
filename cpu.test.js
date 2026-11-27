const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


describe('CPU', () => {
  it('estado inicial', () => {
    const cpu = new CPU();
    expect(cpu.snapshot()).toMatchObject({ A: 0, B: 0, C: 0, D: 0, E: 0, H: 0, L: 0, PC: 0, SP: 0 });
    expect(cpu.halted).toBe(false);
    expect(cpu.flags.snapshot()).toEqual({ S: false, Z: false, P: false, CY: false, AC: false });
  });
  it('fetch/decode/execute/update: PC avança pelo tamanho', () => {
    const cpu = new CPU();
    cpu.memory.load(0, [0x00, 0x3e, 0x01, 0x21, 0x01, 0x02]);
    cpu.step(); expect(cpu.registers.pc).toBe(1);
    cpu.step(); expect(cpu.registers.pc).toBe(3);
    cpu.step(); expect(cpu.registers.pc).toBe(6);
  });
  it('reset: PC=0, sai de HALTED, preserva memória, registos e flags', () => {
    const cpu = new CPU();
    cpu.memory.load(0, [0x3e, 0x09, 0x76]);
    cpu.step(); cpu.step();
    cpu.flags.cy = true;
    expect(cpu.halted).toBe(true);
    cpu.reset();
    expect(cpu.registers.pc).toBe(0);
    expect(cpu.halted).toBe(false);
    expect(cpu.registers.a).toBe(9);
    expect(cpu.flags.cy).toBe(true);
    expect(cpu.memory.read(0)).toBe(0x3e);
  });
  it('initialize zera registos, flags, PC e SP', () => {
    const cpu = new CPU();
    cpu.registers.a = 1; cpu.registers.sp = 5; cpu.registers.pc = 9; cpu.flags.z = true; cpu.halted = true;
    cpu.initialize();
    expect(cpu.snapshot()).toMatchObject({ A: 0, PC: 0, SP: 0 });
    expect(cpu.flags.z).toBe(false);
    expect(cpu.halted).toBe(false);
  });
  it('step em HALTED lança CpuHaltedError', () => {
    const cpu = new CPU();
    cpu.halted = true;
    expect(() => cpu.step()).toThrow(CpuHaltedError);
  });
});
