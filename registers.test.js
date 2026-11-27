const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


describe('Registers', () => {
  it('limita registos de 8 bits', () => {
    const r = new Registers();
    r.a = 0x1ff; expect(r.a).toBe(0xff);
    r.b = 256; expect(r.b).toBe(0);
    r.set8(REG.C, 0x1234); expect(r.c).toBe(0x34);
  });
  it('limita PC e SP a 16 bits', () => {
    const r = new Registers();
    r.pc = 0x10001; expect(r.pc).toBe(1);
    r.sp = -1 & 0xffff; expect(r.sp).toBe(0xffff);
    r.sp = 0x12345; expect(r.sp).toBe(0x2345);
  });
  it('compõe e decompõe os pares BC, DE e HL', () => {
    const r = new Registers();
    r.b = 0x12; r.c = 0x34; expect(r.bc).toBe(0x1234);
    r.de = 0xabcd; expect(r.d).toBe(0xab); expect(r.e).toBe(0xcd);
    r.hl = 0xfffe; expect(r.h).toBe(0xff); expect(r.l).toBe(0xfe);
    r.hl = 0x10000; expect(r.hl).toBe(0);
  });
  it('getPair/setPair incluem SP', () => {
    const r = new Registers();
    r.setPair('SP', 0xbeef); expect(r.getPair('SP')).toBe(0xbeef);
    r.setPair('BC', 0x0102); expect(r.getPair('BC')).toBe(0x0102);
  });
  it('M não é um registo físico', () => {
    const r = new Registers();
    expect(() => r.get8(REG.M)).toThrow(RangeError);
  });
  it('clear coloca tudo a zero', () => {
    const r = new Registers();
    r.a = 5; r.pc = 7; r.sp = 9; r.flags.cy = true;
    r.clear();
    expect([r.a, r.pc, r.sp, r.flags.cy]).toEqual([0, 0, 0, false]);
  });
});
