const { describe, it } = require('node:test');
const A = require('./load');
const { Memory, MEMORY_SIZE, Registers, REG, Flags, evenParity, add8, sub8, inr8, dcr8, UnsupportedOpcodeError, lookup, disassemble, CPU, CpuHaltedError, Emulator, FrontPanelController, DEMO_PROGRAMS } = A;
const { parseHexBytes, parseHexAddress } = A.util;
const { cpuWith, manualScheduler, newEmulator, expect } = require('./helpers');


const LOOP = [0xc3, 0x00, 0x00]; // JMP 0000h (ciclo infinito)

describe('Emulator — execução', () => {
  it('estado inicial é PAUSED', () => {
    expect(newEmulator().emu.state).toBe('PAUSED');
  });
  it('SINGLE STEP executa exatamente uma instrução', () => {
    const { emu } = newEmulator();
    emu.loadBytes(0, [0x3e, 0x05, 0x06, 0x03]);
    emu.step();
    expect(emu.cpu.registers.pc).toBe(2);
    expect(emu.cpu.registers.a).toBe(5);
    expect(emu.cpu.registers.b).toBe(0);
    expect(emu.getHistory()).toHaveLength(1);
  });
  it('STOP interrompe um ciclo infinito', () => {
    const { emu, scheduler } = newEmulator(500);
    emu.loadBytes(0, LOOP);
    emu.run();
    expect(emu.state).toBe('RUNNING');
    for (let i = 0; i < 5; i++) scheduler.flush();
    expect(emu.state).toBe('RUNNING');
    const steps = emu.totalSteps;
    expect(steps).toBeGreaterThanOrEqual(2000);
    emu.stop();
    expect(emu.state).toBe('PAUSED');
    expect(scheduler.flush()).toBe(false); // nenhum lote pendente
    expect(emu.totalSteps).toBe(steps);
  });
  it('RUN executa em lotes: cada tick faz no máximo batchSize instruções', () => {
    const { emu, scheduler } = newEmulator(100);
    emu.loadBytes(0, LOOP);
    emu.run();
    scheduler.flush();
    expect(emu.totalSteps).toBe(100);
    emu.stop();
  });
  it('RUN pára sozinho em HLT e fica HALTED', () => {
    const { emu, scheduler } = newEmulator();
    emu.loadBytes(0, [0x00, 0x76]);
    emu.run(); scheduler.flush();
    expect(emu.state).toBe('HALTED');
    expect(emu.cpu.registers.pc).toBe(2);
    expect(scheduler.hasPending()).toBe(false);
  });
  it('RUN não retoma a CPU em HALTED; só RESET', () => {
    const { emu } = newEmulator();
    emu.loadBytes(0, [0x76]);
    emu.step();
    expect(emu.state).toBe('HALTED');
    expect(emu.run()).toBe(false);
    expect(emu.state).toBe('HALTED');
    expect(emu.step()).toBeNull();
    emu.reset();
    expect(emu.state).toBe('PAUSED');
    expect(emu.run()).toBe(true);
    emu.stop();
  });
  it('opcode inválido → estado ERROR com endereço, opcode e mensagem', () => {
    const { emu, scheduler } = newEmulator();
    emu.loadBytes(0, [0x00, 0xd3]);
    emu.run(); scheduler.flush();
    expect(emu.state).toBe('ERROR');
    expect(emu.lastError).toMatchObject({ address: 1, opcode: 0xd3 });
    expect(emu.lastError.message).toContain('0001h');
    expect(emu.run()).toBe(false);
    expect(emu.step()).toBeNull();
    emu.reset();
    expect(emu.state).toBe('PAUSED');
    expect(emu.lastError).toBeNull();
  });
  it('RESET preserva memória, registos e flags', () => {
    const { emu } = newEmulator();
    emu.loadBytes(0, [0x3e, 0xff, 0xc6, 0x01, 0x76]);
    emu.step(); emu.step(); emu.step();
    emu.reset();
    expect(emu.cpu.registers.pc).toBe(0);
    expect(emu.cpu.registers.a).toBe(0);
    expect(emu.cpu.flags.cy).toBe(true);
    expect(emu.memory.read(0)).toBe(0x3e);
  });
  it('Inicializar máquina limpa tudo', () => {
    const { emu } = newEmulator();
    emu.loadBytes(0, [0x3e, 0xff, 0xc6, 0x01, 0x76]);
    emu.cpu.registers.sp = 0x1234;
    emu.step(); emu.step(); emu.step();
    emu.initialize();
    expect(emu.memory.dump(0, 5)).toEqual([0, 0, 0, 0, 0]);
    expect(emu.cpu.snapshot()).toMatchObject({ A: 0, PC: 0, SP: 0 });
    expect(emu.cpu.flags.snapshot()).toEqual({ S: false, Z: false, P: false, CY: false, AC: false });
    expect(emu.state).toBe('PAUSED');
    expect(emu.getHistory()).toHaveLength(0);
  });
  it('histórico limitado às últimas 200 instruções', () => {
    const { emu, scheduler } = newEmulator(1000);
    emu.loadBytes(0, LOOP);
    emu.run(); scheduler.flush(); emu.stop();
    expect(emu.getHistory().length).toBe(200);
  });
  it('não permite alterar memória durante RUN', () => {
    const { emu } = newEmulator();
    emu.loadBytes(0, LOOP);
    emu.run();
    expect(() => emu.loadBytes(0x10, [1])).toThrow();
    emu.stop();
  });
  it('funciona com o scheduler real (setTimeout)', async () => {
    const emu = new Emulator({ batchSize: 10 });
    emu.loadBytes(0, [0x00, 0x00, 0x00, 0x76]);
    emu.run();
    await new Promise((r) => setTimeout(r, 50));
    expect(emu.state).toBe('HALTED');
  });
  it('manualScheduler helper existe', () => {
    expect(manualScheduler().hasPending()).toBe(false);
  });
});

describe('Painel frontal', () => {
  const panel = () => new FrontPanelController(newEmulator().emu);

  it('interruptores A15..A0', () => {
    const p = panel();
    p.setSwitch(15, true); p.setSwitch(0, true);
    expect(p.getSwitches()).toBe(0x8001);
    p.toggleSwitch(15);
    expect(p.getSwitches()).toBe(0x0001);
    expect(() => p.setSwitch(16, true)).toThrow(RangeError);
  });
  it('EXAMINE seleciona o endereço e mostra o conteúdo', () => {
    const p = panel();
    p.emulator.memory.write(0x0123, 0x5a);
    p.setSwitches(0x0123);
    expect(p.examine().ok).toBe(true);
    expect(p.getExamineAddress()).toBe(0x0123);
    expect(p.getAddressLeds()).toBe(0x0123);
    expect(p.getDataLeds()).toBe(0x5a);
  });
  it('EXAMINE NEXT incrementa primeiro e depois mostra (com wrap)', () => {
    const p = panel();
    p.emulator.memory.write(0x0011, 0x77);
    p.setSwitches(0x0010); p.examine();
    p.examineNext();
    expect(p.getExamineAddress()).toBe(0x0011);
    expect(p.getDataLeds()).toBe(0x77);
    p.setSwitches(0xffff); p.examine(); p.examineNext();
    expect(p.getExamineAddress()).toBe(0);
  });
  it('DEPOSIT escreve os 8 interruptores inferiores no endereço de inspeção', () => {
    const p = panel();
    p.setSwitches(0x0040); p.examine();
    p.setSwitches(0xab34); // os 8 bits baixos = 34h
    p.deposit();
    expect(p.emulator.memory.read(0x0040)).toBe(0x34);
    expect(p.emulator.memory.read(0x0041)).toBe(0);
    expect(p.getExamineAddress()).toBe(0x0040);
  });
  it('DEPOSIT NEXT incrementa primeiro e depois escreve', () => {
    const p = panel();
    p.setSwitches(0x0040); p.examine();
    p.setSwitches(0x00cc); p.depositNext();
    expect(p.getExamineAddress()).toBe(0x0041);
    expect(p.emulator.memory.read(0x0041)).toBe(0xcc);
    expect(p.emulator.memory.read(0x0040)).toBe(0);
  });
  it('programação manual completa pelo painel (DEPOSIT NEXT) e execução', () => {
    const p = panel();
    p.setSwitches(0); p.examine();
    const prog = [0x3e, 0x05, 0x06, 0x03, 0x80, 0x32, 0x80, 0x00, 0x76];
    p.setSwitches(prog[0]); p.deposit();
    for (const b of prog.slice(1)) { p.setSwitches(b); p.depositNext(); }
    p.reset();
    p.run();
    const s = p.emulator.state; expect(s).toBe('RUNNING');
    p.emulator.runBatch();
    expect(p.emulator.state).toBe('HALTED');
    expect(p.emulator.memory.read(0x80)).toBe(8);
  });
  it('RUN, STOP e SINGLE STEP', () => {
    const p = panel();
    p.emulator.loadBytes(0, [0xc3, 0x00, 0x00]);
    expect(p.singleStep().ok).toBe(true);
    expect(p.emulator.totalSteps).toBe(1);
    expect(p.run().ok).toBe(true);
    expect(p.singleStep().ok).toBe(false); // exige pausa
    expect(p.stop().ok).toBe(true);
    expect(p.emulator.state).toBe('PAUSED');
    expect(p.stop().ok).toBe(false);
  });
  it('comandos de edição/inspeção são recusados durante RUN', () => {
    const p = panel();
    p.emulator.loadBytes(0, [0xc3, 0x00, 0x00]);
    p.run();
    for (const r of [p.examine(), p.examineNext(), p.deposit(), p.depositNext(), p.loadProgram(0, [1], false)]) {
      expect(r.ok).toBe(false);
    }
    expect(p.emulator.memory.read(0)).toBe(0xc3);
    p.stop();
  });
  it('SINGLE STEP e RUN recusados em HALTED', () => {
    const p = panel();
    p.emulator.loadBytes(0, [0x76]);
    p.singleStep();
    expect(p.emulator.state).toBe('HALTED');
    expect(p.singleStep().ok).toBe(false);
    expect(p.run().ok).toBe(false);
    expect(p.emulator.state).toBe('HALTED');
  });
  it('RESET: PC=0, endereço de inspeção=0, pausa; preserva memória, registos e flags', () => {
    const p = panel();
    p.emulator.loadBytes(0, [0x3e, 0xff, 0xc6, 0x01, 0x76]);
    p.singleStep(); p.singleStep(); p.singleStep();
    p.setSwitches(0x0004); p.examine();
    p.reset();
    expect(p.emulator.cpu.registers.pc).toBe(0);
    expect(p.getExamineAddress()).toBe(0);
    expect(p.emulator.state).toBe('PAUSED');
    expect(p.emulator.memory.read(0)).toBe(0x3e);
    expect(p.emulator.cpu.flags.cy).toBe(true);
  });
  it('RESET durante RUN pára a execução', () => {
    const p = panel();
    p.emulator.loadBytes(0, [0xc3, 0x00, 0x00]);
    p.run(); p.reset();
    expect(p.emulator.state).toBe('PAUSED');
  });
  it('Inicializar máquina é distinto de RESET: limpa a memória', () => {
    const p = panel();
    p.emulator.loadBytes(0, [1, 2, 3]);
    p.setSwitches(2); p.examine();
    p.initialize();
    expect(p.emulator.memory.dump(0, 3)).toEqual([0, 0, 0]);
    expect(p.getExamineAddress()).toBe(0);
  });
  it('loadProgram (Hex Loader) escreve sequencialmente e opcionalmente define o PC', () => {
    const p = panel();
    const r = p.loadProgram(0x0100, [1, 2, 3], true);
    expect(r.ok).toBe(true);
    expect(p.emulator.memory.dump(0x100, 3)).toEqual([1, 2, 3]);
    expect(p.emulator.cpu.registers.pc).toBe(0x100);
    expect(p.loadProgram(0xfffe, [1, 2, 3], false).ok).toBe(false);
  });
  it('notifica subscritores', () => {
    const p = panel();
    let n = 0; p.subscribe(() => n++);
    p.toggleSwitch(3); p.examine();
    expect(n).toBeGreaterThanOrEqual(2);
  });
});
