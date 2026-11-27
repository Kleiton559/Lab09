const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


describe('Hex Loader — validação', () => {
  it('aceita bytes separados por espaços (qualquer capitalização)', () => {
    expect(parseHexBytes('3E 05 06 03 80 32 80 00 76')).toEqual({ ok: true, value: [0x3e, 5, 6, 3, 0x80, 0x32, 0x80, 0, 0x76] });
    expect(parseHexBytes(' 0a  fF\n1 ')).toEqual({ ok: true, value: [0x0a, 0xff, 0x01] });
  });
  it('rejeita vazio, não-hex e valores fora de 00–FF com mensagens claras', () => {
    expect(parseHexBytes('   ').ok).toBe(false);
    const bad = parseHexBytes('3E ZZ');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain('ZZ');
    const big = parseHexBytes('3E 100');
    expect(big.ok).toBe(false);
    if (!big.ok) expect(big.error).toContain('100');
  });
  it('endereços 0000–FFFF', () => {
    expect(parseHexAddress('0080')).toEqual({ ok: true, value: 0x80 });
    expect(parseHexAddress('FFFF')).toEqual({ ok: true, value: 0xffff });
    expect(parseHexAddress('10000').ok).toBe(false);
    expect(parseHexAddress('xyz').ok).toBe(false);
    expect(parseHexAddress('').ok).toBe(false);
  });
});
