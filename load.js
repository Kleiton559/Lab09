// Carrega os scripts clássicos do navegador (mesma ordem do index.html) em Node.
const path = require('path');
const files = [
  'core/utils', 'core/memory', 'core/flags', 'core/registers', 'core/alu', 'core/decoder',
  'core/disassembler', 'core/executor', 'core/cpu', 'core/emulator', 'panel/front-panel-controller', 'programs',
];
files.forEach((f) => require(path.join(__dirname, '..', 'js', f + '.js')));
module.exports = globalThis.Altair;
