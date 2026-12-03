// Servidor de salas de SparksGames (fase 2).
// Hace tres cosas nada mas: sirve los archivos, genera el QR y reenvia
// mensajes entre la pantalla y el telefono de una misma sala.

import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(__dirname, "..");
const PUERTO = Number(process.env.PUERTO || 8080);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

// ---------------------------------------------------------------- salas
// codigo -> { pantalla: ws, telefono: ws, creada: ms }
const salas = new Map();

function nuevoCodigo() {
  let codigo;
  do {
    codigo = String(Math.floor(1000 + Math.random() * 9000));
  } while (salas.has(codigo));
  return codigo;
}

// La pantalla corre en localhost, pero el telefono necesita la URL publica
// (HTTPS) para que sus sensores funcionen. La sacamos del tunel si existe.
async function urlPublica() {
  if (process.env.PUBLICO) return process.env.PUBLICO.replace(/\/$/, "");

  for (const puerto of [4040, 4041]) {
    try {
      const respuesta = await fetch("http://127.0.0.1:" + puerto + "/api/tunnels", {
        signal: AbortSignal.timeout(900)
      });
      if (!respuesta.ok) continue;
      const datos = await respuesta.json();
      const tunel = (datos.tunnels || []).find((t) =>
        String(t.public_url || "").startsWith("https://")
      );
      if (tunel) return tunel.public_url.replace(/\/$/, "");
    } catch {
      // no hay tunel en ese puerto, seguimos
    }
  }
  return null;
}

// ---------------------------------------------------------------- estatico
async function servirArchivo(req, res) {
  let ruta;
  try {
    ruta = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400).end("peticion invalida");
    return;
  }

  if (ruta === "/") ruta = "/pantalla/index.html";
  if (ruta.endsWith("/")) ruta += "index.html";

  const archivo = path.join(RAIZ, path.normalize(ruta));
  if (!archivo.startsWith(RAIZ)) {
    res.writeHead(403).end("fuera de rango");
    return;
  }

  try {
    const info = await stat(archivo);
    if (info.isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("es una carpeta");
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(archivo).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    createReadStream(archivo).pipe(res);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("no encontrado");
  }
}

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/api/qr") {
    const texto = url.searchParams.get("texto") || "";
    try {
      const svg = await QRCode.toString(texto, {
        type: "svg",
        margin: 1,
        color: { dark: "#0a0f1e", light: "#b8ff5c" },
        errorCorrectionLevel: "M"
      });
      res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" });
      res.end(svg);
    } catch (error) {
      res.writeHead(500).end("no se pudo generar el QR: " + error.message);
    }
    return;
  }

  if (url.pathname === "/api/salud") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, salas: salas.size, publico: await urlPublica() }));
    return;
  }

  servirArchivo(req, res);
});

// ---------------------------------------------------------------- websocket
const wss = new WebSocketServer({ server: servidor, path: "/ws" });

function enviar(ws, objeto) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(objeto));
}

function cerrarSala(codigo) {
  const sala = salas.get(codigo);
  if (!sala) return;
  salas.delete(codigo);
  console.log("[sala " + codigo + "] cerrada");
}

wss.on("connection", (ws) => {
  ws.rol = null;
  ws.codigo = null;
  ws.vivo = true;

  ws.on("pong", () => {
    ws.vivo = true;
  });

  ws.on("message", async (bruto) => {
    let m;
    try {
      m = JSON.parse(bruto.toString());
    } catch {
      return;
    }

    // ---- la pantalla abre una sala
    if (m.tipo === "crear-sala") {
      const codigo = nuevoCodigo();
      salas.set(codigo, { pantalla: ws, telefono: null, creada: Date.now() });
      ws.rol = "pantalla";
      ws.codigo = codigo;

      const base = await urlPublica();
      const enlace = base ? base + "/control/jugar.html?sala=" + codigo : null;

      enviar(ws, { tipo: "sala-creada", codigo, enlace, publico: Boolean(base) });
      console.log("[sala " + codigo + "] creada");
      return;
    }

    // ---- el telefono entra a una sala
    if (m.tipo === "entrar") {
      const codigo = String(m.codigo || "").trim();
      const sala = salas.get(codigo);

      if (!sala) {
        enviar(ws, { tipo: "error", motivo: "sala-no-existe" });
        return;
      }
      if (sala.telefono && sala.telefono.readyState === 1) {
        // reconexion: reemplazamos el telefono viejo
        enviar(sala.telefono, { tipo: "reemplazado" });
        try {
          sala.telefono.close();
        } catch {}
      }

      sala.telefono = ws;
      ws.rol = "telefono";
      ws.codigo = codigo;

      enviar(ws, { tipo: "entrada-ok", codigo });
      enviar(sala.pantalla, { tipo: "telefono-conectado" });
      console.log("[sala " + codigo + "] telefono conectado");
      return;
    }

    // ---- control en vivo: la pantalla es la unica que juega
    if (m.tipo === "control" || m.tipo === "golpe") {
      if (ws.rol !== "telefono") return;
      const sala = salas.get(ws.codigo);
      if (!sala || !sala.pantalla) return;

      if (m.tipo === "control") {
        enviar(sala.pantalla, {
          tipo: "control",
          x: Number(m.x) || 0,
          y: Number(m.y) || 0
        });
      } else {
        enviar(sala.pantalla, {
          tipo: "golpe",
          mag: Number(m.mag) || 0
        });
      }
    }
  });

  ws.on("close", () => {
    if (!ws.codigo) return;
    const sala = salas.get(ws.codigo);
    if (!sala) return;

    if (ws.rol === "pantalla") {
      enviar(sala.telefono, { tipo: "pantalla-cerrada" });
      cerrarSala(ws.codigo);
    } else if (sala.telefono === ws) {
      sala.telefono = null;
      enviar(sala.pantalla, { tipo: "telefono-desconectado" });
      console.log("[sala " + ws.codigo + "] telefono desconectado");
    }
  });
});

// limpia telefonos muertos cada 30s
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.vivo === false) return ws.terminate();
    ws.vivo = false;
    try {
      ws.ping();
    } catch {}
  });
}, 30000);

// limpia salas abandonadas (2 horas)
setInterval(() => {
  const limite = Date.now() - 2 * 60 * 60 * 1000;
  for (const [codigo, sala] of salas) {
    if (sala.creada < limite && !sala.telefono) cerrarSala(codigo);
  }
}, 10 * 60 * 1000);

servidor.listen(PUERTO, "127.0.0.1", async () => {
  const base = await urlPublica();
  console.log("");
  console.log("  SPARKSGAMES - servidor de salas");
  console.log("  --------------------------------------");
  console.log("  pantalla:  http://127.0.0.1:" + PUERTO + "/");
  console.log("  control:   http://127.0.0.1:" + PUERTO + "/control/");
  console.log("  tunel:     " + (base || "sin tunel (el QR no se puede generar)"));
  console.log("");
  if (!base) {
    console.log("  Para probar en el telefono hace falta un tunel HTTPS:");
    console.log("    ngrok http " + PUERTO);
    console.log("");
  }
});
