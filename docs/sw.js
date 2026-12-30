// Guarda o site no aparelho para abrir na hora e sem internet.
// VERSAO sai do conteúdo dos arquivos: rode "npm run versao" depois de mexer em docs/. O teste confere.
const VERSAO = "ac16c92812";
const SITE = `girassombra-site-${VERSAO}`, DADOS = "girassombra-dados", LETRAS = "girassombra-letras";
const ARQUIVOS = [
  "./", "estilo.css", "ajustes.js", "app.js", "base.js", "calculo.js", "caminhos.js", "cena.js", "ceu.js", "clima.js", "cores.js", "dados.js", "horarios.js", "icones.js", "instalar.js",
  "link.js", "lugares.js", "mapa.js", "mascotes.js", "montar.css", "montar.js", "preferencias.js", "relato.js", "rotas.js", "seletor.js", "telas.js", "temas.js", "viagem.js", "viagens.js", "manifest.webmanifest",
  "mascote/cabeca.svg", "mascote/direita.svg", "mascote/dormindo.svg", "mascote/duvida.svg", "mascote/esquerda.svg", "mascote/ola.svg", "mascote/tanto-faz.svg", "mascote/icone-192.png",
];
const raiz = new URL("./", self.location.href);

self.addEventListener("install", (e) => {
  // "reload" pula o cache do navegador, para não misturar arquivos de versões diferentes.
  e.waitUntil(caches.open(SITE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(new URL(a, raiz), { cache: "reload" })))));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("girassombra-site-") && k !== SITE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "assumir") self.skipWaiting(); });

/** Tenta a internet por um tempo curto e usa o guardado se ela falhar ou demorar. */
async function redePrimeiro(pedido, espera) {
  const cache = await caches.open(DADOS), guardado = await cache.match(pedido);
  const rede = fetch(pedido).then(async (r) => { if (r.ok) await cache.put(pedido, r.clone()); return r; });
  if (!guardado) return rede;
  const demora = new Promise((certo) => { setTimeout(() => certo(guardado), espera); });
  return Promise.race([rede.then((r) => (r.ok ? r : guardado)).catch(() => guardado), demora]);
}
async function guardadoPrimeiro(pedido, nome) {
  const cache = await caches.open(nome), guardado = await cache.match(pedido);
  if (guardado) return guardado;
  const r = await fetch(pedido);
  if (r.ok) await cache.put(pedido, r.clone());
  return r;
}

self.addEventListener("fetch", (e) => {
  const { request: p } = e, url = new URL(p.url);
  if (p.method !== "GET") return;
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") { e.respondWith(guardadoPrimeiro(p, LETRAS)); return; }
  if (url.origin !== raiz.origin || !url.pathname.startsWith(raiz.pathname)) return;
  const nome = url.pathname.slice(raiz.pathname.length);
  if (nome.startsWith("dados/")) { e.respondWith(redePrimeiro(p, 2500)); return; }
  if (nome === "" || nome === "index.html") { e.respondWith(caches.open(SITE).then((c) => c.match(raiz.href)).then((r) => r ?? fetch(p))); return; }
  // Os outros mascotes só são guardados quando a pessoa escolhe. Sem internet e sem o desenho, entra o girassol na mesma pose.
  if (nome.startsWith("mascotes/")) { e.respondWith(guardadoPrimeiro(p, SITE).catch(() => caches.open(SITE).then((c) => c.match(new URL(`mascote/${nome.split("/").pop()}`, raiz).href)).then((r) => r ?? Response.error()))); return; }
  if (ARQUIVOS.includes(nome)) e.respondWith(caches.open(SITE).then((c) => c.match(new URL(nome, raiz).href)).then((r) => r ?? fetch(p)));
});
