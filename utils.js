/* Utilitários: formatação hexadecimal e validação de texto hexadecimal. */
(function () {
  'use strict';
  const A = (globalThis.Altair = globalThis.Altair || {});

  const hex8 = (v) => (v & 0xff).toString(16).toUpperCase().padStart(2, '0');
  const hex16 = (v) => (v & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  const asm8 = (v) => hex8(v) + 'h';     // notação Intel: 05h
  const asm16 = (v) => hex16(v) + 'h';   // 0080h
  const bin8 = (v) => (v & 0xff).toString(2).padStart(8, '0');

  /** "3E 05 06" -> {ok:true,value:[...]} | {ok:false,error}. Rejeita não-hex e valores fora de 00–FF. */
  function parseHexBytes(text) {
    const tokens = text.trim().split(/[\s,;]+/).filter((t) => t.length > 0);
    if (tokens.length === 0) return { ok: false, error: 'Introduza pelo menos um byte hexadecimal.' };
    const bytes = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (!/^[0-9a-fA-F]+$/.test(t)) {
        return { ok: false, error: `Byte ${i + 1} inválido: "${t}" não é hexadecimal (use 0–9 e A–F).` };
      }
      const v = parseInt(t, 16);
      if (v > 0xff) {
        return { ok: false, error: `Byte ${i + 1} fora do intervalo: "${t}" excede FF (um byte tem 00–FF).` };
      }
      bytes.push(v);
    }
    return { ok: true, value: bytes };
  }

  /** "0080" -> endereço 0000–FFFF. */
  function parseHexAddress(text) {
    const t = text.trim().replace(/h$/i, '');
    if (t.length === 0) return { ok: false, error: 'Introduza um endereço hexadecimal (0000–FFFF).' };
    if (!/^[0-9a-fA-F]+$/.test(t)) return { ok: false, error: `Endereço inválido: "${text.trim()}" não é hexadecimal.` };
    const v = parseInt(t, 16);
    if (v > 0xffff) return { ok: false, error: `Endereço fora do intervalo: "${t}" excede FFFF.` };
    return { ok: true, value: v };
  }

  A.util = { hex8, hex16, asm8, asm16, bin8, parseHexBytes, parseHexAddress };
})();
