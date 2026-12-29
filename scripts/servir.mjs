// Abre o site no computador: node scripts/servir.mjs
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const RAIZ = path.join(import.meta.dirname, "../docs");
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
http.createServer((pedido, resposta) => {
  const nome = decodeURIComponent(new URL(pedido.url, "http://x").pathname);
  const arquivo = path.join(RAIZ, nome.endsWith("/") ? `${nome}index.html` : nome);
  if (!arquivo.startsWith(RAIZ)) { resposta.writeHead(403).end(); return; }
  fs.readFile(arquivo, (erro, dados) => {
    resposta.writeHead(erro ? 404 : 200, { "content-type": `${TIPOS[path.extname(arquivo)] ?? "text/plain"};charset=utf-8`, "cache-control": "no-store" });
    resposta.end(dados);
  });
}).listen(8123, "127.0.0.1", () => console.log("http://localhost:8123"));
