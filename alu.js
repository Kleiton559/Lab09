/**
 * ALU do Intel 8080 — decisões técnicas sobre as flags
 * ADD/ADI : res = A + op.  CY = carry do bit 7; AC = carry do bit 3 para o bit 4.
 * SUB/SUI : calculado como A + (~op) + 1, tal como no hardware.
 *           CY = borrow (1 quando A < op, i.e. NÃO houve carry-out);
 *           AC = carry-out do bit 3 dessa soma (AC=1 quando (A&0F) >= (op&0F); SUB A deixa AC=1).
 * INR     : res = r + 1.   Atualiza S,Z,P,AC; CY PRESERVADO.
 * DCR     : res = r + FFh. Atualiza S,Z,P,AC; CY PRESERVADO. AC=1 quando o nibble baixo != 0.
 * P       : 1 quando o número de bits a 1 do resultado de 8 bits é par.
 * Fonte: Intel 8080 Microcomputer Systems User's Manual.
 */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});

  function add8(flags, a, b) {
    const sum = a + b, res = sum & 0xff;
    flags.cy = sum > 0xff;
    flags.ac = (a & 0x0f) + (b & 0x0f) > 0x0f;
    flags.setSZP(res);
    return res;
  }
  function sub8(flags, a, b) {
    const nb = ~b & 0xff, sum = a + nb + 1, res = sum & 0xff;
    flags.cy = sum <= 0xff; // sem carry-out => borrow
    flags.ac = (a & 0x0f) + (nb & 0x0f) + 1 > 0x0f;
    flags.setSZP(res);
    return res;
  }
  function inr8(flags, v) {
    const res = (v + 1) & 0xff;
    flags.ac = (v & 0x0f) + 1 > 0x0f;
    flags.setSZP(res);
    return res; // CY preservado
  }
  function dcr8(flags, v) {
    const res = (v + 0xff) & 0xff;
    flags.ac = (v & 0x0f) + 0x0f > 0x0f;
    flags.setSZP(res);
    return res; // CY preservado
  }

  A.add8 = add8; A.sub8 = sub8; A.inr8 = inr8; A.dcr8 = dcr8;
})();
