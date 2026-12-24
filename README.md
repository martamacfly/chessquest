# ChessQuest

Juego de estrategia y preguntas para dos jugadores: recluta tu ejército de fantasía y gana cada duelo respondiendo.

Jugar: https://martamacfly.github.io/chessquest/

## Cambiar el juego

El código está en `fuente/`. Los archivos de la raíz (`index.html`, `sw.js`, iconos...) son la web publicada y se generan: no los edites a mano. Hace falta Node.js 20 o posterior.

1. Crea una rama desde `main` y cambia lo que necesites en `fuente/`.
2. Para probarlo, abre `fuente/index.html` en el navegador.
3. Genera la web: `node fuente/herramientas/generar.js`
4. Pasa las pruebas: `node --test fuente/pruebas/motor.test.js fuente/pruebas/web.test.js`
5. Abre una pull request. Al fusionarla en `main`, la web se actualiza sola.

Si `index.html` da conflicto con otra pull request, actualiza tu rama, resuelve los conflictos de `fuente/` y vuelve a generar la web.

| Archivo | Contenido |
|---|---|
| `fuente/js/preguntas.js` | Preguntas por tema |
| `fuente/js/motor.js` | Reglas |
| `fuente/js/juego.js` | Pantallas e interacción |
| `fuente/js/escena.js` | Tablero 3D |
| `fuente/js/dibujos.js` | Retratos de las tropas |
| `fuente/js/vendor/` | three.js (licencia MIT) |
