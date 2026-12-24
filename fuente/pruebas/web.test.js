// Avisa si se ha cambiado el código y falta volver a generar la web.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { abierta } = require('../herramientas/generar.js');

const RAIZ = path.join(__dirname, '..', '..'), PWA = path.join(__dirname, '..', 'pwa');
const texto = ruta => fs.readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n');

test('la web publicada está generada con el código actual', () => {
  const aviso = 'Ejecuta: node fuente/herramientas/generar.js';
  assert.ok(texto(path.join(RAIZ, 'index.html')) === abierta(), aviso);
  for (const f of fs.readdirSync(PWA)) {
    const leer = /\.(js|webmanifest)$/.test(f) ? texto : r => fs.readFileSync(r, 'latin1');
    assert.ok(leer(path.join(RAIZ, f)) === leer(path.join(PWA, f)), `${f}: ${aviso}`);
  }
});
