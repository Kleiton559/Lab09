/** Registos de 8 bits (A,B,C,D,E,H,L) e 16 bits (PC,SP), pares BC/DE/HL e flags. */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});

  // Códigos de 3 bits iguais aos da codificação dos opcodes 8080.
  const REG = { B: 0, C: 1, D: 2, E: 3, H: 4, L: 5, M: 6, A: 7 };
  const REG_NAMES = ['B', 'C', 'D', 'E', 'H', 'L', 'M', 'A'];

  class Registers {
    constructor() {
      this.r = new Uint8Array(8); // Uint8Array limita automaticamente a 00–FF; índice 6 (M) não é físico
      this._pc = 0;
      this._sp = 0;
      this.flags = new A.Flags();
    }
    get8(code) {
      if (code === REG.M || code < 0 || code > 7) throw new RangeError(`Código de registo inválido: ${code}`);
      return this.r[code];
    }
    set8(code, value) {
      if (code === REG.M || code < 0 || code > 7) throw new RangeError(`Código de registo inválido: ${code}`);
      this.r[code] = value & 0xff;
    }
    get a() { return this.r[REG.A]; } set a(v) { this.r[REG.A] = v & 0xff; }
    get b() { return this.r[REG.B]; } set b(v) { this.r[REG.B] = v & 0xff; }
    get c() { return this.r[REG.C]; } set c(v) { this.r[REG.C] = v & 0xff; }
    get d() { return this.r[REG.D]; } set d(v) { this.r[REG.D] = v & 0xff; }
    get e() { return this.r[REG.E]; } set e(v) { this.r[REG.E] = v & 0xff; }
    get h() { return this.r[REG.H]; } set h(v) { this.r[REG.H] = v & 0xff; }
    get l() { return this.r[REG.L]; } set l(v) { this.r[REG.L] = v & 0xff; }

    get bc() { return (this.b << 8) | this.c; } set bc(v) { this.b = v >> 8; this.c = v; }
    get de() { return (this.d << 8) | this.e; } set de(v) { this.d = v >> 8; this.e = v; }
    get hl() { return (this.h << 8) | this.l; } set hl(v) { this.h = v >> 8; this.l = v; }

    get pc() { return this._pc; } set pc(v) { this._pc = v & 0xffff; }
    get sp() { return this._sp; } set sp(v) { this._sp = v & 0xffff; }

    getPair(name) {
      switch (name) {
        case 'BC': return this.bc;
        case 'DE': return this.de;
        case 'HL': return this.hl;
        case 'SP': return this.sp;
        default: throw new RangeError(`Par inválido: ${name}`);
      }
    }
    setPair(name, value) {
      switch (name) {
        case 'BC': this.bc = value; break;
        case 'DE': this.de = value; break;
        case 'HL': this.hl = value; break;
        case 'SP': this.sp = value; break;
        default: throw new RangeError(`Par inválido: ${name}`);
      }
    }
    clear() { this.r.fill(0); this._pc = 0; this._sp = 0; this.flags.clear(); }
  }

  A.REG = REG;
  A.REG_NAMES = REG_NAMES;
  A.Registers = Registers;
})();
