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
pantalla/   el juego, se abre en el computador o la TV
control/    el teléfono, se abre con el QR
servidor/   salas y retransmisión de mensajes
```

## Fases

1. **Diagnóstico de sensores** ← en curso. Página que mide cómo responde el
   teléfono real antes de construir nada encima.
2. **Conectar teléfono y pantalla**: sala con QR y código, un cuadrado en la
   pantalla que se mueve con el teléfono.
3. **Juego mínimo**: pelota, paleta, colisión, punto.
4. **Dos jugadores**: dos teléfonos, marcador, rondas.
5. **Pulido**: vibración al golpe, calibración, dificultad, arte.

## Cómo probar la Fase 1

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
