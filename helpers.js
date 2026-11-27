const assert = require('node:assert/strict');
const A = require('./load');

/** CPU com programa carregado. */
function cpuWith(bytes, at = 0) {
  const cpu = new A.CPU();
  cpu.memory.load(at, bytes);
  cpu.registers.pc = at;
  return cpu;
}

/** Scheduler manual: nada corre sozinho; o teste chama flush(). */
function manualScheduler() {
  let pending = null;
  return {
    schedule: (fn) => { pending = fn; return fn; },
    cancel: () => { pending = null; },
    flush: () => { const f = pending; pending = null; if (f) { f(); return true; } return false; },
    hasPending: () => pending !== null,
  };
}

function newEmulator(batchSize = 1000) {
  const scheduler = manualScheduler();
  return { emu: new A.Emulator({ batchSize, scheduler }), scheduler };
}

// Mini-"expect" sobre node:assert (para manter os testes legíveis, sem dependências).
function matches(actual, expected) {
  if (expected === null || typeof expected !== 'object') return actual === expected;
  if (Array.isArray(expected)) return Array.isArray(actual) && expected.every((e, i) => matches(actual[i], e));
  return actual != null && Object.keys(expected).every((k) => matches(actual[k], expected[k]));
}
function expect(actual) {
  return {
    toBe: (e) => assert.strictEqual(actual, e),
    toEqual: (e) => assert.deepStrictEqual(actual, e),
    toBeGreaterThanOrEqual: (e) => assert.ok(actual >= e, `${actual} < ${e}`),
    toBeDefined: () => assert.notStrictEqual(actual, undefined),
    toBeUndefined: () => assert.strictEqual(actual, undefined),
    toBeNull: () => assert.strictEqual(actual, null),
    toBeInstanceOf: (c) => assert.ok(actual instanceof c, `não é instância de ${c.name}`),
    toContain: (s) => assert.ok(actual.includes(s), `"${actual}" não contém "${s}"`),
    toHaveLength: (n) => assert.strictEqual(actual.length, n),
    toMatchObject: (e) => assert.ok(matches(actual, e), `${JSON.stringify(actual)} não corresponde a ${JSON.stringify(e)}`),
    toThrow: (cls) => assert.throws(actual, cls ? (err) => err instanceof cls : undefined),
  };
}

module.exports = { cpuWith, manualScheduler, newEmulator, expect };
