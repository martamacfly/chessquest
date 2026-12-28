# Saber o Caer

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

## Duelos y tropas

Cada acierto suma un punto. Se juegan tres rondas salvo que alguien lleve dos puntos de ventaja tras la segunda. Si hay empate tras la tercera, el atacante responde una pregunta más del último tema: si acierta gana el duelo y si falla lo gana el defensor. Cada pareja de preguntas comparte tema y dificultad (1 fácil, 2 medio, 3 difícil). Los niveles son estimaciones editoriales. Al ampliar el banco conviene añadir parejas del mismo nivel y tema.

El dragón tiene dos vidas y conserva su doble daño al atacar. El bufón cuesta tres puntos, tiene dos vidas y avanza hasta tres casillas. Cuando ataca, su Ruleta elige sin reemplazo tres temas, uno por ronda.

## Lo que se guarda

El navegador guarda los ajustes, las preguntas usadas y la partida en curso (`localStorage`, claves `chessquest-*`). La partida se guarda al acabar cada turno; si se recarga a mitad de un duelo, se vuelve al momento anterior al ataque. Una partida dañada se descarta. Si cambia el formato, hay que subir `version` en `guardarPartida` y `partidaGuardada`. El marcador de revanchas dura mientras no cambien los nombres ni se cierre el juego, y se conserva al continuar una partida a medias.

## Comprobar la jugabilidad

Desde la raíz, después de generar la web:

- `node fuente/herramientas/jugabilidad.js` juega en Chromium a dos anchos de pantalla, comprueba duelos de dos y tres rondas, la revancha, las ayudas del gólem y el historial de preguntas. Requiere el paquete `playwright` y su Chromium. La variable `CHROMIUM` permite indicar otro ejecutable.
- `node fuente/herramientas/animaciones.js` requiere también WebGL. Comprueba los pasos del enano, el vuelo del dragón, el combate y un desempate con el bufón.
- `node fuente/herramientas/equilibrio.js` simula 8.400 partidas con las reglas vigentes. Añade `--dragon-3` para comparar con un dragón de tres vidas solo en la simulación.

El torneo usa 15 puntos por bando, incluido el rey. Cada composición disputa 200 partidas contra cada una de las otras seis por perfil, alternando la iniciativa. Ambos jugadores conocen el 25 % o el 75 % de las respuestas y, en el resto, eligen al azar entre las opciones disponibles. Atacan al rey si pueden, luego a cualquier rival y, si no hay ataque, se acercan al rey. `primero` cuenta victorias de quien mueve primero y `largas` partidas sin resolver tras 150 turnos.

Los resultados comparan composiciones con esa estrategia. El tamaño del tablero depende del ejército más numeroso. El simulador no mide cuánto sabe cada persona de cada tema ni cómo aprovecharía una formación defensiva.
