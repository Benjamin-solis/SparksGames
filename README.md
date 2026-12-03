# SparksGames

Juego de tenis retro pixel art donde **el teléfono es la raqueta** y la partida
se ve en la pantalla grande.

## La idea

El teléfono actúa como control por movimiento (acelerómetro y giroscopio) y la
pantalla del computador o la TV muestra el juego. Se conectan por un link: la
pantalla muestra un QR y un código de 4 dígitos, el teléfono entra escaneando.
No se instala ninguna app.

La inspiración es el género de deportes con control de movimiento (tipo Wii
Sports), no su contenido: nombre, personajes, arte y sonido son propios.

## Decisiones tomadas

| Tema | Decisión |
| --- | --- |
| Primer juego | Tenis de cancha |
| Entrada del teléfono | Web por link / QR |
| Control | Dos modos elegibles: apuntar (inclinación) y golpear (swing) |
| Primera versión jugable | 1 jugador contra la máquina |
| Estilo visual | Retro pixel art |
| Stack | TypeScript + Canvas 2D en el navegador |
| Salas | Servidor que solo reenvía mensajes entre pantalla y teléfonos |

## Estructura

```
pantalla/index.html      el juego, se abre en el computador o la TV
control/index.html       diagnostico de sensores (fase 1)
control/jugar.html       el telefono jugando, se abre con el QR
servidor/index.js        servidor de salas, archivos y QR
```

## Fases

1. **Diagnóstico de sensores** ✅ hecho. Página que mide cómo responde el
   teléfono real antes de construir nada encima.
2. **Conectar teléfono y pantalla** ← en curso. Sala con QR y código, y una
   paleta en la pantalla que se mueve con el teléfono.
3. **Juego mínimo** ✅ hecho: pelota, paleta, colisión, punto, máquina y
   marcador. Gana el primero en llegar a 5.
4. **Dos jugadores**: dos teléfonos, marcador, rondas.
5. **Pulido**: vibración al golpe, calibración, dificultad, arte.

## Calibración medida (fase 1)

Medido en el teléfono del dueño del proyecto:

- **Umbral de golpe: 35.** Con valores menores marcaba golpes con solo temblar.
- **Inclinación**: respuesta suave, sirve como control principal "apuntar".
- El umbral vive en `control/jugar.html` (constante `UMBRAL`).

## Cómo se juega

- La pantalla muestra la cancha desde arriba: tú a la izquierda (azul), la
  máquina a la derecha (naranja).
- **Inclinar el teléfono** mueve la raqueta de arriba a abajo.
- **Centrar**: el control toma como cero la inclinación con la que agarras el
  teléfono (automático al activar, y a mano con el botón CENTRAR). Sin eso la
  raqueta arranca corrida y hay que inclinar de más.
- **Sensibilidad**: en el teléfono, de 1x a 3x. A 1.6x la cancha completa se
  recorre con unos 26° de inclinación.
- **Manotear** (pasar el umbral 35) le da potencia al golpe: la pelota vuelve
  más rápida si el manotazo coincide con el contacto.
- La pelota acelera a medida que el punto se alarga, con un tope.
- Cae al lado: punto para el rival. Gana el primero en llegar a 5.
- Sonido: pitidos generados con WebAudio, sin archivos de audio.

## Cómo correrlo

```bash
npm install      # una sola vez
npm start        # servidor en http://127.0.0.1:8080
```

Luego:

- **Pantalla**: `http://127.0.0.1:8080/`
- **Teléfono**: se entra escaneando el QR que muestra la pantalla.

En otra terminal, para que el teléfono tenga HTTPS (obligatorio para los
sensores):

```bash
ngrok http 8080
```

El servidor detecta el túnel solo y arma el QR con la URL pública. Si hay dos
túneles a la vez, se puede forzar con la variable `PUBLICO=https://...`.

## Cómo probar la Fase 1 (diagnóstico)

La página es `control/index.html` y no necesita instalar nada.

Los sensores de movimiento **solo funcionan en HTTPS**. En `localhost` funcionan
en el computador, pero abrir la página en el teléfono por la IP de la red local
(`http://192.168...`) hace que el navegador los bloquee. Para probar en el
teléfono hace falta una URL HTTPS.

Servir en local:

```bash
python3 -m http.server 8080
```

y abrir `http://localhost:8080/control/`.

## Flujo de trabajo

Se trabaja en local y se commitea en local. El `push` a GitHub lo hace el dueño
del repositorio. Ver `AGENTS.md` para las reglas del proyecto.
