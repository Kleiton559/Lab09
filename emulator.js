/**
 * Máquina completa: memória + CPU + estado de execução + histórico.
 * Estados: RUNNING, PAUSED, HALTED, ERROR.
 */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const HISTORY_LIMIT = 200;

  const timeoutScheduler = {
    schedule: (fn) => setTimeout(fn, 0),
    cancel: (h) => clearTimeout(h),
  };

  class Emulator {
    /** options: { batchSize, scheduler } — o scheduler é injetável para testes. */
    constructor(options = {}) {
      this.memory = new A.Memory();
      this.cpu = new A.CPU(this.memory);
      this.state = 'PAUSED';
      this.lastError = null;
      this.totalSteps = 0;
      this.recentMemoryChanges = []; // para realçar no Memory Viewer
      this.history = [];
      this.listeners = new Set();
      this.batchSize = options.batchSize || 2000; // lote: mantém o navegador responsivo
      this.scheduler = options.scheduler || timeoutScheduler;
      this.handle = null;
    }

    subscribe(l) { this.listeners.add(l); return () => this.listeners.delete(l); }
    notify() { this.listeners.forEach((l) => l()); }
    getHistory() { return this.history; }

    /** Executa uma instrução; devolve null em caso de opcode inválido (estado ERROR). */
    executeOne() {
      try {
        const result = this.cpu.step();
        this.totalSteps++;
        this.history.push(result);
        if (result.halted) this.state = 'HALTED';
        return result;
      } catch (e) {
        if (e instanceof A.UnsupportedOpcodeError) {
          this.state = 'ERROR';
          this.lastError = { address: e.address, opcode: e.opcode, message: e.message };
          return null;
        }
        throw e;
      }
    }

    trimHistory() {
      if (this.history.length > HISTORY_LIMIT) this.history = this.history.slice(-HISTORY_LIMIT);
    }

    /** SINGLE STEP: só quando PAUSED. */
    step() {
      if (this.state !== 'PAUSED') return null;
      const result = this.executeOne();
      this.recentMemoryChanges = result ? result.memoryChanges : [];
      this.trimHistory();
      this.notify();
      return result;
    }

    /** Executa até maxSteps instruções enquanto RUNNING. Pára em HLT ou erro. */
    runBatch(maxSteps = this.batchSize) {
      let n = 0;
      const changes = [];
      while (this.state === 'RUNNING' && n < maxSteps) {
        const r = this.executeOne();
        if (r) { n++; changes.push(...r.memoryChanges); }
      }
      if (n > 0) this.recentMemoryChanges = changes.slice(-64);
      this.trimHistory();
      this.notify();
      return n;
    }

    /** RUN: não retira a CPU de HALTED nem de ERROR. */
    run() {
      if (this.state === 'RUNNING') return true;
      if (this.state !== 'PAUSED') return false;
      this.state = 'RUNNING';
      this.notify();
      this.scheduleTick();
      return true;
    }

    scheduleTick() {
      this.handle = this.scheduler.schedule(() => {
        this.handle = null;
        this.runBatch();
        if (this.state === 'RUNNING') this.scheduleTick();
      });
    }

    cancelTick() {
      if (this.handle !== null) this.scheduler.cancel(this.handle);
      this.handle = null;
    }

    /** STOP: suspende a execução preservando o estado. */
    stop() {
      if (this.state !== 'RUNNING') return false;
      this.cancelTick();
      this.state = 'PAUSED';
      this.notify();
      return true;
    }

    /** RESET: PC=0, sai de HALTED/ERROR, PAUSED. Preserva memória, registos e flags. */
    reset() {
      this.cancelTick();
      this.cpu.reset();
      this.state = 'PAUSED';
      this.lastError = null;
      this.recentMemoryChanges = [];
      this.notify();
    }

    /** Inicializar máquina: memória, registos, flags, PC, SP a zero; PAUSED; histórico limpo. */
    initialize() {
      this.cancelTick();
      this.memory.clear();
      this.cpu.initialize();
      this.state = 'PAUSED';
      this.lastError = null;
      this.history = [];
      this.totalSteps = 0;
      this.recentMemoryChanges = [];
      this.notify();
    }

    /** Escreve bytes na memória (bloqueado durante RUN). */
    loadBytes(address, bytes) {
      if (this.state === 'RUNNING') throw new Error('Não é possível alterar a memória durante RUN. Use STOP primeiro.');
      const changes = this.memory.recordWrites(() => this.memory.load(address, bytes));
      this.recentMemoryChanges = changes;
      this.notify();
      return changes;
    }

    depositByte(address, value) { this.loadBytes(address, [value]); }
  }

  A.Emulator = Emulator;
  A.HISTORY_LIMIT = HISTORY_LIMIT;
})();
