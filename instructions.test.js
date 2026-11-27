const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


describe('Instruções', () => {
  it('NOP avança o PC e nada mais', () => {
    const cpu = cpuWith([0x00]);
    const r = cpu.step();
    expect(cpu.registers.pc).toBe(1);
    expect(r.registerChanges).toEqual([]);
    expect(r.memoryChanges).toEqual([]);
  });

  it('HLT: PC avança, entra em HALTED, deixa de executar', () => {
    const cpu = cpuWith([0x76, 0x00]);
    const r = cpu.step();
    expect(cpu.halted).toBe(true);
    expect(cpu.registers.pc).toBe(1);
    expect(r.halted).toBe(true);
    expect(() => cpu.step()).toThrow();
    expect(cpu.registers.pc).toBe(1);
  });

  it('76h é HLT e não MOV M,M', () => {
    expect(lookup(0x76)?.mnemonic).toBe('HLT');
    expect(lookup(0x7f)?.mnemonic).toBe('MOV'); // MOV A,A
  });

  it('MVI para todos os registos e para M', () => {
    const regs = ['B', 'C', 'D', 'E', 'H', 'L'];
    regs.forEach((name, i) => {
      const cpu = cpuWith([0x06 | (i << 3), 0x40 + i]);
      cpu.step();
      expect(cpu.registers.get8(i)).toBe(0x40 + i);
      expect(name).toBeDefined();
    });
    const a = cpuWith([0x3e, 0x99]); a.step(); expect(a.registers.a).toBe(0x99);
    const m = cpuWith([0x36, 0x77]); m.registers.hl = 0x2000; m.step();
    expect(m.memory.read(0x2000)).toBe(0x77);
    expect(m.registers.pc).toBe(2);
  });

  it('MOV entre registos e com M', () => {
    const cpu = cpuWith([0x78]); cpu.registers.b = 0x5a; cpu.step(); // MOV A,B
    expect(cpu.registers.a).toBe(0x5a);
    const c2 = cpuWith([0x77]); c2.registers.a = 0x11; c2.registers.hl = 0x3000; c2.step(); // MOV M,A
    expect(c2.memory.read(0x3000)).toBe(0x11);
    const c3 = cpuWith([0x46]); c3.registers.hl = 0x3000; c3.memory.write(0x3000, 0x22); c3.step(); // MOV B,M
    expect(c3.registers.b).toBe(0x22);
  });

  it('LXI BC, DE, HL e SP (Little Endian)', () => {
    const cpu = cpuWith([0x01, 0x34, 0x12, 0x11, 0x78, 0x56, 0x21, 0xbc, 0x9a, 0x31, 0xff, 0xff]);
    for (let i = 0; i < 4; i++) cpu.step();
    expect(cpu.registers.bc).toBe(0x1234);
    expect(cpu.registers.de).toBe(0x5678);
    expect(cpu.registers.hl).toBe(0x9abc);
    expect(cpu.registers.sp).toBe(0xffff);
    expect(cpu.registers.pc).toBe(12);
  });

  it('LDA e STA', () => {
    const cpu = cpuWith([0x32, 0x00, 0x20, 0x3e, 0x00, 0x3a, 0x00, 0x20]);
    cpu.registers.a = 0xab;
    cpu.step(); expect(cpu.memory.read(0x2000)).toBe(0xab);
    cpu.step(); expect(cpu.registers.a).toBe(0);
    cpu.step(); expect(cpu.registers.a).toBe(0xab);
  });

  it('ADD, ADI, SUB, SUI', () => {
    const cpu = cpuWith([0x3e, 0x05, 0x06, 0x03, 0x80, 0xc6, 0x02, 0x90, 0xd6, 0x01]);
    cpu.step(); cpu.step(); cpu.step(); expect(cpu.registers.a).toBe(8);
    cpu.step(); expect(cpu.registers.a).toBe(10);
    cpu.step(); expect(cpu.registers.a).toBe(7);
    cpu.step(); expect(cpu.registers.a).toBe(6);
  });

  it('ADD M / SUB M usam HL', () => {
    const cpu = cpuWith([0x86, 0x96]); // ADD M; SUB M
    cpu.registers.hl = 0x4000; cpu.memory.write(0x4000, 0x10); cpu.registers.a = 0x20;
    cpu.step(); expect(cpu.registers.a).toBe(0x30);
    cpu.step(); expect(cpu.registers.a).toBe(0x20);
  });

  it('INR/DCR em registos e em M', () => {
    const cpu = cpuWith([0x04, 0x05, 0x34, 0x35]);
    cpu.step(); expect(cpu.registers.b).toBe(1);
    cpu.step(); expect(cpu.registers.b).toBe(0);
    cpu.registers.hl = 0x5000; cpu.memory.write(0x5000, 0xff);
    cpu.step(); expect(cpu.memory.read(0x5000)).toBe(0);
    cpu.step(); expect(cpu.memory.read(0x5000)).toBe(0xff);
  });

  it('JMP, JZ e JNZ: tomados e não tomados', () => {
    const jmp = cpuWith([0xc3, 0x34, 0x12]); jmp.step();
    expect(jmp.registers.pc).toBe(0x1234);

    const jzT = cpuWith([0xca, 0x00, 0x10]); jzT.flags.z = true;
    expect(jzT.step().branchTaken).toBe(true); expect(jzT.registers.pc).toBe(0x1000);
    const jzN = cpuWith([0xca, 0x00, 0x10]); jzN.flags.z = false;
    expect(jzN.step().branchTaken).toBe(false); expect(jzN.registers.pc).toBe(3);

    const jnzT = cpuWith([0xc2, 0x00, 0x10]); jnzT.flags.z = false;
    expect(jnzT.step().branchTaken).toBe(true); expect(jnzT.registers.pc).toBe(0x1000);
    const jnzN = cpuWith([0xc2, 0x00, 0x10]); jnzN.flags.z = true;
    expect(jnzN.step().branchTaken).toBe(false); expect(jnzN.registers.pc).toBe(3);
  });

  it('Operando M e endereçamento via HL', () => {
    const cpu = cpuWith([0x21, 0x00, 0x60, 0x36, 0x42, 0x7e]); // LXI H,6000; MVI M,42; MOV A,M
    cpu.step(); cpu.step(); cpu.step();
    expect(cpu.memory.read(0x6000)).toBe(0x42);
    expect(cpu.registers.a).toBe(0x42);
    expect(cpu.getReg(REG.M)).toBe(0x42);
  });

  it('PC com wrap-around ao executar em FFFFh', () => {
    const cpu = cpuWith([0x00], 0xffff); // NOP em FFFFh
    cpu.step();
    expect(cpu.registers.pc).toBe(0x0000);
    const jm = cpuWith([0x3e], 0xffff); jm.memory.write(0x0000, 0x7b); // MVI A com operando em 0000h
    jm.step();
    expect(jm.registers.a).toBe(0x7b);
    expect(jm.registers.pc).toBe(0x0001);
  });

  it('opcode não suportado gera erro controlado sem alterar estado', () => {
    const cpu = cpuWith([0x00, 0xff]); // NOP; RST 7 (não suportado)
    cpu.step();
    let err;
    try { cpu.step(); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(UnsupportedOpcodeError);
    const e = err;
    expect(e.address).toBe(1); expect(e.opcode).toBe(0xff);
    expect(e.message).toContain('0001h'); expect(e.message).toContain('FFh');
    expect(cpu.registers.pc).toBe(1);
  });

  it('não implementa instruções do 8085 (RIM=20h, SIM=30h)', () => {
    expect(lookup(0x20)).toBeUndefined();
    expect(lookup(0x30)).toBeUndefined();
  });

  it('StepResult descreve a instrução, alterações e PC', () => {
    const cpu = cpuWith([0x3e, 0x05, 0x32, 0x80, 0x00]);
    const a = cpu.step();
    expect(a).toMatchObject({ address: 0, opcode: 0x3e, bytes: [0x3e, 0x05], size: 2, text: 'MVI A,05h', pcBefore: 0, pcAfter: 2 });
    expect(a.registerChanges).toEqual([{ name: 'A', before: 0, after: 5 }]);
    const s = cpu.step();
    expect(s.memoryChanges).toEqual([{ address: 0x80, before: 0, after: 5 }]);
    expect(s.text).toBe('STA 0080h');
  });

  it('disassemble marca opcodes desconhecidos', () => {
    const cpu = cpuWith([0xd3]);
    expect(disassemble(cpu.memory, 0).supported).toBe(false);
  });
});
