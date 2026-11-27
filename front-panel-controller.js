/**
 * Lógica do painel frontal do Altair 8800 (sem DOM).
 * Interruptores A15..A0; os 8 inferiores (A7..A0) também servem de dados.
 *  - EXAMINE/DEPOSIT (e NEXT) operam sobre o "endereço de inspeção", independente do PC.
 *  - Durante RUN os comandos de edição/inspeção são recusados (só STOP, RESET e Inicializar atuam).
 */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const { hex8, hex16 } = A.util;

  class FrontPanelController {
    constructor(emulator) {
      this.emulator = emulator || new A.Emulator();
      this.switches = 0;
      this.examineAddress = 0;
      this.mode = 'examine'; // 'examine' | 'pc' — o que os LEDs de endereço mostram
      this.message = 'Máquina pronta.';
      this.version = 0;
      this.listeners = new Set();
      this.emulator.subscribe(() => this.notify());
    }

    subscribe(l) { this.listeners.add(l); return () => this.listeners.delete(l); }
    notify() { this.version++; this.listeners.forEach((l) => l()); }

    getSwitches() { return this.switches; }
    getSwitch(bit) { return ((this.switches >> bit) & 1) === 1; }
    getDataSwitches() { return this.switches & 0xff; }
    getExamineAddress() { return this.examineAddress; }
    getMessage() { return this.message; }

    /** LEDs de endereço: endereço de inspeção, ou PC depois de executar. */
    getAddressLeds() { return this.mode === 'examine' ? this.examineAddress : this.emulator.cpu.registers.pc; }
    /** LEDs de dados: conteúdo da memória no endereço mostrado. */
    getDataLeds() { return this.emulator.memory.read(this.getAddressLeds()); }

    setSwitch(bit, on) {
      if (!Number.isInteger(bit) || bit < 0 || bit > 15) throw new RangeError(`Interruptor inválido: A${bit}`);
      this.switches = on ? (this.switches | (1 << bit)) : (this.switches & ~(1 << bit) & 0xffff);
      this.notify();
    }
    toggleSwitch(bit) { this.setSwitch(bit, !this.getSwitch(bit)); }
    setSwitches(value) { this.switches = value & 0xffff; this.notify(); }

    _blocked(cmd) {
      if (this.emulator.state === 'RUNNING') return this._finish(false, `${cmd} indisponível durante RUN. Prima STOP primeiro.`);
      return null;
    }
    _finish(ok, message) { this.message = message; this.notify(); return { ok, message }; }

    examine() {
      const b = this._blocked('EXAMINE'); if (b) return b;
      this.examineAddress = this.switches;
      this.mode = 'examine';
      return this._finish(true, `EXAMINE ${hex16(this.examineAddress)}h = ${hex8(this.emulator.memory.read(this.examineAddress))}h`);
    }
    examineNext() {
      const b = this._blocked('EXAMINE NEXT'); if (b) return b;
      this.examineAddress = (this.examineAddress + 1) & 0xffff; // incrementa primeiro
      this.mode = 'examine';
      return this._finish(true, `EXAMINE NEXT ${hex16(this.examineAddress)}h = ${hex8(this.emulator.memory.read(this.examineAddress))}h`);
    }
    deposit() {
      const b = this._blocked('DEPOSIT'); if (b) return b;
      this.mode = 'examine';
      this.emulator.depositByte(this.examineAddress, this.getDataSwitches());
      return this._finish(true, `DEPOSIT ${hex8(this.getDataSwitches())}h → ${hex16(this.examineAddress)}h`);
    }
    depositNext() {
      const b = this._blocked('DEPOSIT NEXT'); if (b) return b;
      this.examineAddress = (this.examineAddress + 1) & 0xffff; // incrementa primeiro
      this.mode = 'examine';
      this.emulator.depositByte(this.examineAddress, this.getDataSwitches());
      return this._finish(true, `DEPOSIT NEXT ${hex8(this.getDataSwitches())}h → ${hex16(this.examineAddress)}h`);
    }

    run() {
      const s = this.emulator.state;
      if (s === 'HALTED') return this._finish(false, 'CPU em HALTED: RUN não retoma a execução. Use RESET.');
      if (s === 'ERROR') return this._finish(false, 'CPU em ERROR: corrija o programa e use RESET.');
      this.mode = 'pc';
      this.emulator.run();
      return this._finish(true, 'RUN: execução contínua iniciada.');
    }
    stop() {
      if (!this.emulator.stop()) return this._finish(false, 'STOP: a máquina não está em execução.');
      this.mode = 'pc';
      return this._finish(true, `STOP: execução suspensa em PC=${hex16(this.emulator.cpu.registers.pc)}h.`);
    }
    singleStep() {
      const s = this.emulator.state;
      if (s === 'RUNNING') return this._finish(false, 'SINGLE STEP requer a máquina em pausa. Prima STOP.');
      if (s === 'HALTED') return this._finish(false, 'SINGLE STEP indisponível: CPU em HALTED. Use RESET.');
      if (s === 'ERROR') return this._finish(false, 'SINGLE STEP indisponível: CPU em ERROR. Use RESET.');
      this.mode = 'pc';
      const r = this.emulator.step();
      if (!r) return this._finish(false, (this.emulator.lastError && this.emulator.lastError.message) || 'Erro de execução.');
      return this._finish(true, `SINGLE STEP: ${r.text} (${hex16(r.address)}h).`);
    }

    /** RESET: PC=0, sai de HLT, endereço de inspeção=0, pausa. Preserva memória, registos e flags. */
    reset() {
      this.emulator.reset();
      this.examineAddress = 0;
      this.mode = 'examine';
      return this._finish(true, 'RESET: PC=0000h, máquina em pausa. Memória e registos preservados.');
    }

    /** Inicializar máquina: limpa memória, registos, flags, PC e SP. */
    initialize() {
      this.emulator.initialize();
      this.examineAddress = 0;
      this.mode = 'examine';
      return this._finish(true, 'Máquina inicializada: memória, registos e flags a zero.');
    }

    /** Hex Loader: escreve bytes e, opcionalmente, coloca o PC no endereço inicial. */
    loadProgram(address, bytes, setPc) {
      if (this.emulator.state === 'RUNNING') return this._finish(false, 'Carregamento indisponível durante RUN. Prima STOP.');
      try {
        this.emulator.loadBytes(address, bytes);
      } catch (e) {
        return this._finish(false, e.message);
      }
      if (setPc) this.emulator.cpu.registers.pc = address;
      this.mode = 'examine';
      this.examineAddress = address;
      return this._finish(true, `${bytes.length} byte(s) carregado(s) em ${hex16(address)}h–${hex16(address + bytes.length - 1)}h${setPc ? `; PC=${hex16(address)}h` : ''}.`);
    }
  }

  A.FrontPanelController = FrontPanelController;
})();
