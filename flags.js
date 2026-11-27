/* Flags do Intel 8080: S, Z, P, CY, AC. */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});
  const FLAG_NAMES = ['S', 'Z', 'P', 'CY', 'AC'];

  /** true quando o número de bits a 1 do byte é par. */
  function evenParity(value) {
    let v = value & 0xff, ones = 0;
    while (v) { ones += v & 1; v >>= 1; }
    return (ones & 1) === 0;
  }

  class Flags {
    constructor() { this.s = this.z = this.p = this.cy = this.ac = false; }
    clear() { this.s = this.z = this.p = this.cy = this.ac = false; }
    /** Atualiza S, Z, P a partir de um resultado de 8 bits (não toca em CY nem AC). */
    setSZP(result) {
      const r = result & 0xff;
      this.s = (r & 0x80) !== 0;
      this.z = r === 0;
      this.p = evenParity(r);
    }
    snapshot() { return { S: this.s, Z: this.z, P: this.p, CY: this.cy, AC: this.ac }; }
  }

  A.Flags = Flags;
  A.FLAG_NAMES = FLAG_NAMES;
  A.evenParity = evenParity;
})();
