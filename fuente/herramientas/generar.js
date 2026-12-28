// Junta el juego en un solo archivo y deja la web lista en la raíz del repositorio.
// Uso, desde cualquier carpeta: node fuente/herramientas/generar.js
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const FUENTE = path.join(__dirname, '..');
const WEB = path.join(FUENTE, '..');
const leer = ruta => fs.readFileSync(path.join(FUENTE, ruta), 'utf8').replace(/\r\n/g, '\n');

function juntar() {
  const html = leer('index.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, r) => `<style>\n${leer(r)}</style>`)
    .replace(/<script src="([^"]+)"><\/script>/g, (_, r) => `<script>\n${leer(r).replace(/<\/script/gi, '<\\/script')}</script>`);
  if (/<script src=|rel="stylesheet"/.test(html)) throw new Error('Queda algún archivo sin incluir.');
  return html;
}

const DIRECCION = 'https://martamacfly.github.io/chessquest/';
const DESCRIPCION = 'Recluta tu ejército de fantasía y gana cada duelo respondiendo preguntas. Juego de estrategia gratis para dos jugadores.';
function abierta() {
  const cabeza = `<meta name="description" content="${DESCRIPCION}">
  <meta name="theme-color" content="#14211f">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Saber o Caer">
  <meta property="og:description" content="${DESCRIPCION}">
  <meta property="og:url" content="${DIRECCION}">
  <meta property="og:image" content="${DIRECCION}compartir.jpg">
  <meta property="og:locale" content="es_ES">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="${DIRECCION}">
  <link rel="manifest" href="app.webmanifest">
  <link rel="apple-touch-icon" href="icono-180.png">
`;
  const registro = "<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});</script>\n";
  const html = juntar(), fin = html.lastIndexOf('</body>');
  return html.slice(0, fin).replace('</head>', () => cabeza + '</head>') + registro + html.slice(fin);
}

if (require.main === module) {
  fs.writeFileSync(path.join(WEB, 'index.html'), abierta());
  for (const f of fs.readdirSync(path.join(FUENTE, 'pwa'))) fs.copyFileSync(path.join(FUENTE, 'pwa', f), path.join(WEB, f));
  console.log('Listo: web generada en la raíz del repositorio.');
}
module.exports = { abierta };
