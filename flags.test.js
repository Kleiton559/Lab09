const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


describe('Flags (ALU)', () => {
  it('Sign: bit 7 do resultado', () => {
    const f = new Flags();
    add8(f, 0x7f, 0x01); expect(f.s).toBe(true);
    add8(f, 0x01, 0x01); expect(f.s).toBe(false);
  });
  it('Zero', () => {
    const f = new Flags();
    add8(f, 0xff, 0x01); expect(f.z).toBe(true);
    add8(f, 0x01, 0x01); expect(f.z).toBe(false);
  });
  it('Paridade par e ímpar', () => {
    expect(evenParity(0x00)).toBe(true);
    expect(evenParity(0x03)).toBe(true);
    expect(evenParity(0x01)).toBe(false);
    expect(evenParity(0x07)).toBe(false);
    expect(evenParity(0xff)).toBe(true);
    const f = new Flags();
    add8(f, 0x01, 0x02); expect(f.p).toBe(true);  // 03 = 2 bits
    add8(f, 0x01, 0x00); expect(f.p).toBe(false); // 01 = 1 bit
  });
  it('Paridade é calculada sobre o resultado final de 8 bits (FF+01 = 00 → par)', () => {
    const f = new Flags();
    add8(f, 0xff, 0x01);
    expect(f.p).toBe(true);
  });
  it('Carry na soma', () => {
    const f = new Flags();
    add8(f, 0xff, 0x01); expect(f.cy).toBe(true);
    add8(f, 0x80, 0x7f); expect(f.cy).toBe(false);
    add8(f, 0x80, 0x80); expect(f.cy).toBe(true);
  });
  it('Auxiliary Carry na soma (bit 3 → 4)', () => {
    const f = new Flags();
    add8(f, 0x0f, 0x01); expect(f.ac).toBe(true);
    add8(f, 0x0e, 0x01); expect(f.ac).toBe(false);
    add8(f, 0x08, 0x08); expect(f.ac).toBe(true);
  });
  it('Subtração: resultado, CY = borrow', () => {
    const f = new Flags();
    expect(sub8(f, 0x05, 0x03)).toBe(0x02); expect(f.cy).toBe(false);
    expect(sub8(f, 0x03, 0x05)).toBe(0xfe); expect(f.cy).toBe(true); expect(f.s).toBe(true);
    expect(sub8(f, 0x05, 0x05)).toBe(0x00); expect(f.cy).toBe(false); expect(f.z).toBe(true);
    expect(sub8(f, 0x00, 0x01)).toBe(0xff); expect(f.cy).toBe(true);
  });
  it('Subtração: AC (8080: A + ~op + 1, carry do bit 3)', () => {
    const f = new Flags();
    sub8(f, 0x10, 0x01); expect(f.ac).toBe(false); // borrow do nibble
    sub8(f, 0x0f, 0x01); expect(f.ac).toBe(true);
    sub8(f, 0x05, 0x05); expect(f.ac).toBe(true);  // SUB A deixa AC=1 no 8080
  });
  it('INR preserva CY (ambos os valores) e atualiza AC/Z', () => {
    const f = new Flags();
    f.cy = true;
    expect(inr8(f, 0xff)).toBe(0); expect(f.cy).toBe(true); expect(f.z).toBe(true); expect(f.ac).toBe(true);
    f.cy = false;
    inr8(f, 0x0f); expect(f.cy).toBe(false); expect(f.ac).toBe(true);
    inr8(f, 0x01); expect(f.ac).toBe(false);
  });
  it('DCR preserva CY (ambos os valores) e atualiza AC/Z', () => {
    const f = new Flags();
    f.cy = true;
    expect(dcr8(f, 0x01)).toBe(0); expect(f.cy).toBe(true); expect(f.z).toBe(true);
    f.cy = false;
    expect(dcr8(f, 0x00)).toBe(0xff); expect(f.cy).toBe(false); expect(f.s).toBe(true);
    dcr8(f, 0x10); expect(f.ac).toBe(false); // borrow do nibble
    dcr8(f, 0x11); expect(f.ac).toBe(true);
  });
  it('INR/DCR via CPU preservam CY', () => {
    const cpu = cpuWith([0x3c, 0x3d]); // INR A; DCR A
    cpu.flags.cy = true;
    cpu.step(); cpu.step();
    expect(cpu.flags.cy).toBe(true);
  });
  it('transferências não alteram flags (MOV, MVI, LXI, LDA, STA, JMP, NOP)', () => {
    const cpu = cpuWith([0x3e, 0x00, 0x47, 0x21, 0x00, 0x10, 0x3a, 0x00, 0x20, 0x32, 0x00, 0x20, 0xc3, 0x0f, 0x00, 0x00]);
    cpu.flags.s = true; cpu.flags.cy = true; cpu.flags.ac = true; cpu.flags.z = false; cpu.flags.p = false;
    const before = cpu.flags.snapshot();
    for (let i = 0; i < 7; i++) cpu.step();
    expect(cpu.flags.snapshot()).toEqual(before);
  });
  it('ADD/SUB atualizam as cinco flags através da CPU', () => {
    const cpu = cpuWith([0x3e, 0xff, 0x06, 0x01, 0x80]); // MVI A,FF; MVI B,01; ADD B
    cpu.step(); cpu.step(); cpu.step();
    expect(cpu.flags.snapshot()).toEqual({ S: false, Z: true, P: true, CY: true, AC: true });
  });
});
