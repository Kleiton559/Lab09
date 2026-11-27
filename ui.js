/**
 * Interface: liga o DOM ao FrontPanelController. Não contém lógica de instruções —
 * só apresenta o estado do núcleo e reencaminha os comandos.
 */
(function () {
  'use strict';
  const A = globalThis.Altair;
  const { hex8, hex16, bin8, parseHexAddress, parseHexBytes } = A.util;

  const panel = new A.FrontPanelController(new A.Emulator());
  const emu = panel.emulator;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STATE_TEXT = {
    RUNNING: 'A executar',
    PAUSED: 'Em pausa',
    HALTED: 'Parada por HLT — use RESET',
    ERROR: 'Erro de execução — use RESET',
  };

  /* ---------- Construção do painel (feita uma única vez) ---------- */
  const ADDR_BITS = Array.from({ length: 16 }, (_, i) => 15 - i);
  const DATA_BITS = [7, 6, 5, 4, 3, 2, 1, 0];

  function ledHtml(prefix, bit) {
    return `<div class="led-wrap" id="${prefix}-wrap-${bit}"><span class="led" id="${prefix}-led-${bit}" aria-hidden="true"></span>` +
      `<span class="led-label">${prefix === 'a' ? 'A' : 'D'}${bit}</span><span class="led-val" id="${prefix}-val-${bit}">0</span></div>`;
  }
  $('addr-leds').innerHTML = ADDR_BITS.map((b) => ledHtml('a', b)).join('');
  $('data-leds').innerHTML = DATA_BITS.map((b) => ledHtml('d', b)).join('');

  $('switches').innerHTML = ADDR_BITS.map((b) =>
    `<div class="sw-col ${b < 8 ? 'data-bit' : ''}">` +
    `<button id="sw-${b}" type="button" role="switch" aria-checked="false" aria-label="Interruptor A${b}" class="toggle down" data-bit="${b}"><span class="stem"></span></button>` +
    `<span class="sw-name">A${b}</span><span class="sw-state" id="sw-state-${b}">OFF</span></div>`).join('');

  $('switches').addEventListener('click', (e) => {
    const btn = e.target.closest('.toggle');
    if (btn) panel.toggleSwitch(Number(btn.dataset.bit));
  });
  // Teclado: setas ← → movem o foco entre interruptores (Espaço/Enter alternam).
  $('switches').addEventListener('keydown', (e) => {
    const btn = e.target.closest('.toggle');
    if (!btn) return;
    const move = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (!move) return;
    const next = $('sw-' + (Number(btn.dataset.bit) + move));
    if (next) { e.preventDefault(); next.focus(); }
  });

  document.querySelectorAll('.lever').forEach((b) => b.addEventListener('click', () => panel[b.dataset.cmd]()));
  $('btn-init').addEventListener('click', () => {
    if (window.confirm('Inicializar a máquina apaga TODA a memória, registos e flags. Continuar?')) panel.initialize();
  });

  /* ---------- Memory Viewer ---------- */
  let viewStart = 0;
  const gotoMem = (addr) => {
    viewStart = addr & 0xfff0;
    $('mv-input').value = hex16(viewStart);
    $('mv-error').classList.add('hidden');
    renderMemory();
  };
  $('mv-go').addEventListener('click', submitMem);
  $('mv-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitMem(); });
  function submitMem() {
    const r = parseHexAddress($('mv-input').value);
    if (!r.ok) { $('mv-error').textContent = r.error; $('mv-error').classList.remove('hidden'); return; }
    gotoMem(r.value);
  }
  $('mv-prev').addEventListener('click', () => gotoMem((viewStart - 256) & 0xffff));
  $('mv-next').addEventListener('click', () => gotoMem((viewStart + 256) & 0xffff));
  $('mv-pc').addEventListener('click', () => gotoMem(emu.cpu.registers.pc));
  $('mv-exam').addEventListener('click', () => gotoMem(panel.getExamineAddress()));

  /* ---------- Hex Loader ---------- */
  $('hl-load').addEventListener('click', () => {
    const show = (ok, text) => {
      const p = $('hl-msg');
      p.className = ok ? 'ok' : 'error';
      p.setAttribute('role', ok ? 'status' : 'alert');
      p.textContent = (ok ? '✔ ' : '⚠ ') + text;
    };
    const a = parseHexAddress($('hl-addr').value);
    if (!a.ok) return show(false, a.error);
    const b = parseHexBytes($('hl-bytes').value);
    if (!b.ok) return show(false, b.error);
    const r = panel.loadProgram(a.value, b.value, $('hl-pc').checked);
    show(r.ok, r.message);
  });

  /* ---------- Programas de demonstração (listagens construídas uma vez) ---------- */
  $('examples').innerHTML = A.DEMO_PROGRAMS.map((p) => `
    <details class="demo" ${p.id === 'A' ? 'open' : ''}>
      <summary>${esc(p.title)}</summary>
      <p class="hint">${esc(p.summary)}</p>
      <table class="asm-list"><tbody>${p.assembly.map((l) =>
        `<tr><td>${hex16(l.address)}h</td><td>${l.bytes.map(hex8).join(' ')}</td><td class="asm">${esc(l.text)}</td></tr>`).join('')}</tbody></table>
      <p class="bytes">Bytes: <code>${p.bytes.map(hex8).join(' ')}</code></p>
      <button type="button" class="btn primary" data-load="${p.id}">Carregar em 0000h + RESET</button>
      <p class="hint">Depois use SINGLE STEP ou RUN no painel.</p>
      <h4>Resultado esperado <small class="cur-state" id="cur-${p.id}"></small></h4>
      <ul class="checks" id="checks-${p.id}"></ul>
      ${p.explanation ? `<p class="explain">${esc(p.explanation)}</p>` : ''}
      ${p.diagram ? `<pre class="carry-vis" aria-label="Soma de 8 bits com carry">${esc(p.diagram)}</pre>` : ''}
    </details>`).join('');
  $('examples').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-load]');
    if (!btn) return;
    const prog = A.DEMO_PROGRAMS.find((p) => p.id === btn.dataset.load);
    if (panel.loadProgram(0, prog.bytes, true).ok) panel.reset();
  });

  /* ---------- Renderização (chamada a cada notificação do núcleo) ---------- */
  function renderPanel() {
    const addr = panel.getAddressLeds();
    const data = panel.getDataLeds();
    ADDR_BITS.forEach((b) => setLed('a', b, (addr >> b) & 1));
    DATA_BITS.forEach((b) => setLed('d', b, (data >> b) & 1));
    $('addr-text').textContent = hex16(addr) + 'h';
    $('data-text').textContent = `${hex8(data)}h · ${bin8(data)}b`;

    const sw = panel.getSwitches();
    ADDR_BITS.forEach((b) => {
      const on = panel.getSwitch(b);
      const el = $('sw-' + b);
      el.setAttribute('aria-checked', String(on));
      el.className = 'toggle ' + (on ? 'up' : 'down');
      $('sw-state-' + b).textContent = on ? 'ON' : 'OFF';
      $('sw-state-' + b).style.color = on ? 'var(--accent)' : '';
    });
    $('sw-text').textContent = `${hex16(sw)}h · dados = ${hex8(sw & 0xff)}h`;

    const s = emu.state, running = s === 'RUNNING';
    document.querySelectorAll('.lever').forEach((b) => {
      const c = b.dataset.cmd;
      if (c === 'run') b.disabled = s !== 'PAUSED';
      else if (c === 'stop') b.disabled = !running;
      else if (c === 'singleStep') b.disabled = s !== 'PAUSED';
      else if (c === 'reset') b.disabled = false;
      else b.disabled = running; // EXAMINE/DEPOSIT bloqueados durante RUN
    });
  }
  function setLed(prefix, bit, on) {
    $(`${prefix}-led-${bit}`).classList.toggle('on', !!on);
    $(`${prefix}-val-${bit}`).textContent = on ? '1' : '0';
  }

  function renderStatus() {
    const s = emu.state;
    const badge = $('state-badge');
    badge.className = 'state-badge ' + s.toLowerCase();
    badge.textContent = '● ' + s;
    $('state-desc').textContent = STATE_TEXT[s];
    $('state-meta').textContent = 'Instruções executadas: ' + emu.totalSteps;
    $('message').textContent = panel.getMessage();
    const err = emu.lastError, el = $('error');
    if (err) { el.textContent = `⚠ Endereço ${hex16(err.address)}h · opcode ${hex8(err.opcode)}h — ${err.message}`; el.classList.remove('hidden'); }
    else el.classList.add('hidden');
  }

  function renderRegisters() {
    const r = emu.cpu.registers, f = r.flags.snapshot();
    const cell = (n, txt) => `<div class="reg"><span>${n}</span><b>${txt}</b></div>`;
    $('regs8').innerHTML = [['A', r.a], ['B', r.b], ['C', r.c], ['D', r.d], ['E', r.e], ['H', r.h], ['L', r.l]]
      .map(([n, v]) => cell(n, hex8(v) + 'h')).join('');
    $('regs16').innerHTML = [['BC', r.bc], ['DE', r.de], ['HL', r.hl], ['PC', r.pc], ['SP', r.sp]]
      .map(([n, v]) => cell(n, hex16(v) + 'h')).join('');
    $('flags').innerHTML = A.FLAG_NAMES.map((n) =>
      `<div class="flag ${f[n] ? 'on' : ''}"><span class="led ${f[n] ? 'on' : ''}" aria-hidden="true"></span><b>${n}</b><em>${f[n] ? '1 · ativa' : '0 · inativa'}</em></div>`).join('');
  }

  function renderInspector() {
    const pc = emu.cpu.registers.pc;
    const d = A.disassemble(emu.memory, pc);
    $('inspector').innerHTML =
      `<dt>Endereço</dt><dd>${hex16(d.address)}h</dd><dt>Opcode</dt><dd>${hex8(d.opcode)}h</dd>` +
      `<dt>Bytes</dt><dd>${d.bytes.map(hex8).join(' ')}</dd><dt>Instrução</dt><dd>${esc(d.mnemonic)}</dd>` +
      `<dt>Operandos</dt><dd>${esc(d.operands || '—')}</dd><dt>Tamanho</dt><dd>${d.size} byte(s)</dd>`;
    const asm = $('inspector-asm');
    asm.textContent = d.text;
    asm.className = d.supported ? 'asm' : 'asm bad';
  }

  function renderMemory() {
    const pc = emu.cpu.registers.pc, exam = panel.getExamineAddress();
    const changed = new Set(emu.recentMemoryChanges.map((c) => c.address));
    let html = '<thead><tr><th></th>' + Array.from({ length: 16 }, (_, i) => `<th>${i.toString(16).toUpperCase()}</th>`).join('') + '<th>ASCII</th></tr></thead><tbody>';
    for (let i = 0; i < 16; i++) {
      const base = (viewStart + i * 16) & 0xffff;
      const bytes = emu.memory.dump(base, 16);
      html += `<tr><th scope="row">${hex16(base)}</th>`;
      bytes.forEach((b, j) => {
        const a = (base + j) & 0xffff;
        const cls = [a === pc ? 'pc' : '', a === exam ? 'exam' : '', changed.has(a) ? 'chg' : '', b === 0 ? 'zero' : ''].join(' ');
        const tip = `${hex16(a)}h = ${hex8(b)}h${a === pc ? ' · PC' : ''}${a === exam ? ' · inspeção' : ''}${changed.has(a) ? ' · alterado' : ''}`;
        html += `<td class="${cls}" title="${tip}">${hex8(b)}</td>`;
      });
      html += `<td class="ascii">${esc(bytes.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·')).join(''))}</td></tr>`;
    }
    $('mem').innerHTML = html + '</tbody>';
  }

  function renderHistory() {
    const hist = emu.getHistory();
    $('hist-count').textContent = `(últimas ${hist.length} de ${A.HISTORY_LIMIT})`;
    $('hist-empty').classList.toggle('hidden', hist.length > 0);
    $('hist-wrap').classList.toggle('hidden', hist.length === 0);
    const f = (name, v) => (name === 'SP' ? hex16(v) : hex8(v));
    $('hist-body').innerHTML = [...hist].reverse().map((h) => `<tr>
      <td>${hex16(h.pcBefore)}h</td><td>${hex8(h.opcode)}h</td><td>${h.bytes.map(hex8).join(' ')}</td>
      <td class="asm">${esc(h.text)}</td><td>${esc(h.description)}</td>
      <td>${h.registerChanges.map((c) => `${c.name}: ${f(c.name, c.before)}→${f(c.name, c.after)}`).join(', ') || '—'}</td>
      <td>${h.flagChanges.map((c) => `${c.name}: ${+c.before}→${+c.after}`).join(', ') || '—'}</td>
      <td>${h.memoryChanges.map((c) => `[${hex16(c.address)}h]: ${hex8(c.before)}→${hex8(c.after)}`).join(', ') || '—'}</td>
      <td>${hex16(h.pcAfter)}h</td></tr>`).join('');
  }

  function renderExamples() {
    const finished = emu.state === 'HALTED';
    A.DEMO_PROGRAMS.forEach((p) => {
      $('cur-' + p.id).textContent = finished ? '(estado atual)' : '';
      $('checks-' + p.id).innerHTML = p.check(emu).map((c) =>
        `<li class="${finished ? (c.ok ? 'pass' : 'fail') : ''}">${finished ? (c.ok ? '✔' : '✘') : '○'} ${esc(c.label)} <em>(atual: ${esc(c.actual)})</em></li>`).join('');
    });
  }

  function renderLoader() {
    const running = emu.state === 'RUNNING';
    ['hl-addr', 'hl-bytes', 'hl-pc', 'hl-load'].forEach((id) => { $(id).disabled = running; });
    document.querySelectorAll('[data-load]').forEach((b) => { b.disabled = running; });
  }

  function render() {
    renderPanel();
    renderStatus();
    renderRegisters();
    renderInspector();
    renderMemory();
    renderHistory();
    renderExamples();
    renderLoader();
  }

  panel.subscribe(render);
  render();
})();
