/**
 * RAM de 64 KiB (0000h–FFFFh), independente da interface.
 * Endereços e valores são validados (sem truncagem silenciosa). O wrap-around
 * FFFFh→0000h é explícito (read8/read16/wrap).
 */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const MEMORY_SIZE = 0x10000;

  class Memory {
    constructor() {
      this.bytes = new Uint8Array(MEMORY_SIZE);
      this.journal = null;
    }

    static wrap(address) { return address & 0xffff; }

    _check(address) {
      if (!Number.isInteger(address) || address < 0 || address >= MEMORY_SIZE) {
        throw new RangeError(`Endereço inválido: ${address}`);
      }
    }

    read(address) { this._check(address); return this.bytes[address]; }

    write(address, value) {
      this._check(address);
      if (!Number.isInteger(value) || value < 0 || value > 0xff) {
        throw new RangeError(`Valor inválido para um byte: ${value}`);
      }
      const before = this.bytes[address];
      this.bytes[address] = value;
      if (this.journal) this.journal.push({ address, before, after: value });
    }

    /** Operando de 8 bits (com wrap-around do endereço). */
    read8(address) { return this.read(Memory.wrap(address)); }

    /** Operando de 16 bits, Little Endian (byte menos significativo primeiro). */
    read16(address) {
      const lo = this.read(Memory.wrap(address));
      const hi = this.read(Memory.wrap(address + 1));
      return (hi << 8) | lo;
    }

    /** Escreve sequencialmente; falha sem escrever nada se ultrapassar FFFFh ou houver bytes inválidos. */
    load(start, data) {
      this._check(start);
      if (start + data.length > MEMORY_SIZE) {
        throw new RangeError(`Programa não cabe na memória: ${data.length} bytes a partir de ${start.toString(16)}h.`);
      }
      for (const v of data) {
        if (!Number.isInteger(v) || v < 0 || v > 0xff) throw new RangeError(`Valor inválido para um byte: ${v}`);
      }
      data.forEach((v, i) => this.write(start + i, v));
    }

    dump(start, length) {
      const out = [];
      for (let i = 0; i < length; i++) out.push(this.bytes[Memory.wrap(start + i)]);
      return out;
    }

    clear() { this.bytes.fill(0); }

    /** Executa fn() e devolve as escritas feitas durante a sua execução. */
    recordWrites(fn) {
      const previous = this.journal;
      const mine = [];
      this.journal = mine;
      try { fn(); } finally {
        this.journal = previous;
        if (previous) previous.push(...mine);
      }
      return mine;
    }
  }

  A.Memory = Memory;
  A.MEMORY_SIZE = MEMORY_SIZE;
})();
