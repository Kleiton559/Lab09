const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


describe('Memory', () => {
  it('tem 65 536 bytes inicializados a zero', () => {
    const m = new Memory();
    expect(MEMORY_SIZE).toBe(65536);
    expect(m.read(0x0000)).toBe(0);
    expect(m.read(0xffff)).toBe(0);
  });
  it('lê e escreve nos limites 0000h e FFFFh com valores 00h e FFh', () => {
    const m = new Memory();
    m.write(0x0000, 0x00); m.write(0xffff, 0xff);
    expect(m.read(0x0000)).toBe(0x00);
    expect(m.read(0xffff)).toBe(0xff);
    m.write(0x0000, 0xff);
    expect(m.read(0x0000)).toBe(0xff);
  });
  it('rejeita endereços inválidos', () => {
    const m = new Memory();
    expect(() => m.read(-1)).toThrow(RangeError);
    expect(() => m.read(0x10000)).toThrow(RangeError);
    expect(() => m.write(0x10000, 1)).toThrow(RangeError);
    expect(() => m.read(1.5)).toThrow(RangeError);
  });
  it('rejeita valores fora de 00–FF em vez de os truncar', () => {
    const m = new Memory();
    expect(() => m.write(0, 0x100)).toThrow(RangeError);
    expect(() => m.write(0, -1)).toThrow(RangeError);
    expect(m.read(0)).toBe(0);
  });
  it('lê operandos de 16 bits em Little Endian', () => {
    const m = new Memory();
    m.load(0x0010, [0x34, 0x12]);
    expect(m.read16(0x0010)).toBe(0x1234);
  });
  it('wrap-around FFFFh → 0000h em read16 e read8', () => {
    const m = new Memory();
    m.write(0xffff, 0xcd); m.write(0x0000, 0xab);
    expect(m.read16(0xffff)).toBe(0xabcd);
    expect(m.read8(0x10000)).toBe(0xab);
    expect(Memory.wrap(0x10000)).toBe(0);
  });
  it('load não escreve nada se o bloco ultrapassa FFFFh', () => {
    const m = new Memory();
    expect(() => m.load(0xfffe, [1, 2, 3])).toThrow(RangeError);
    expect(m.read(0xfffe)).toBe(0);
  });
  it('clear limpa tudo e recordWrites regista alterações', () => {
    const m = new Memory();
    const ch = m.recordWrites(() => m.write(5, 9));
    expect(ch).toEqual([{ address: 5, before: 0, after: 9 }]);
    m.clear();
    expect(m.read(5)).toBe(0);
  });
});
