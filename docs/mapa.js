// Mapa do trajeto. É um complemento: a lista de trechos e o texto do sol dizem o mesmo em palavras.
import { A_PINO, temSolNoCeu } from "./ceu.js";
import { criar, parado } from "./base.js";

const VERSAO = "https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl";
const ESTILO = "https://tiles.openfreemap.org/styles/positron";

/** Cada lado tem cor e desenho próprios, para não depender só da cor. miolo é um fio claro no meio da linha. */
export const TRACOS = {
  esquerdo: { cor: "#d9480f", nome: "Sol no lado esquerdo" },
  direito: { cor: "#0b4da2", miolo: true, nome: "Sol no lado direito" },
  nenhum: { cor: "#5b6470", nome: "Sem sol direto" },
  andando: { cor: "#5b6470", pontilhado: true, nome: "A pé" },
};

/** Itens da legenda, só dos traços que aparecem. @param {string[]} lados */
export const legenda = (lados, viagem) => [...Object.entries(TRACOS).filter(([l]) => lados.includes(l)).map(([, t]) => {
  const li = criar("li"), traco = (cor, largura, mais = "") => `<path d="M4 6h28" stroke="${cor}" stroke-width="${largura}" stroke-linecap="round"${mais}/>`;
  li.innerHTML = `<svg width="36" height="12" aria-hidden="true">${t.pontilhado ? traco("#fff", 8) + traco(t.cor, 4, ' stroke-dasharray="0 7"') : traco("#fff", 10) + traco(t.cor, 6) + (t.miolo ? traco("#fff", 1.6) : "")}</svg>`;
  li.append(t.nome);
  return li;
}), ...(viagem ? [daViagem(viagem)] : [])];
/** A cor da pessoa é um contorno, separado do traço por branco, para não ser lida como lado do sol. */
function daViagem({ nome, cor }) {
  const li = criar("li");
  li.innerHTML = `<svg width="36" height="20" aria-hidden="true"><path d="M9 10h18" stroke="${cor}" stroke-width="18" stroke-linecap="round"/><path d="M9 10h18" stroke="#fff" stroke-width="9" stroke-linecap="round"/></svg>`;
  li.append(`Contorno: ${nome}`);
  return li;
}

/**
 * @typedef {{lat:number, lon:number}} Lugar
 * @typedef {Object} Cena o que o mapa mostra
 * @property {{pontos:Lugar[], lados:string[]}[]} pedacos  lados[i] é o traço entre o ponto i e o seguinte
 * @property {{texto:string, lugar:Lugar, ancora?:string}[]} pinos
 * @property {{altura:number, direcao:number}} sol
 * @property {{nome:string, cor:string, tinta:string}|null} [viagem]  se o caminho está guardado, a cor que a pessoa escolheu
 */

/** Quanto aumentar os desenhos no celular em "Site para computador" (ver index.html). */
const tela = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tela")) || 1;

let biblioteca, mapa = null, solzinho = null;
function carregar() {
  biblioteca ??= (async () => {
    document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: `${VERSAO}.css` }));
    return import(`${VERSAO}.mjs`);
  })().catch((e) => { biblioteca = undefined; throw e; });
  return biblioteca;
}

export function fecharMapa() {
  solzinho?.olheiro.disconnect();
  mapa?.remove();
  mapa = solzinho = null;
}

/** Junta segmentos seguidos do mesmo lado em uma linha só. */
function linhasPorLado(pedacos) {
  const feicoes = [];
  for (const { pontos, lados } of pedacos) {
    let ultima = null;
    for (let i = 0; i < pontos.length - 1; i++) {
      const fim = [pontos[i + 1].lon, pontos[i + 1].lat];
      if (ultima?.properties.lado === lados[i]) { ultima.geometry.coordinates.push(fim); continue; }
      ultima = { type: "Feature", properties: { lado: lados[i] }, geometry: { type: "LineString", coordinates: [[pontos[i].lon, pontos[i].lat], fim] } };
      feicoes.push(ultima);
    }
  }
  return { type: "FeatureCollection", features: feicoes };
}

/* ---------- sol na borda ---------- */
// O mapa não gira, então o norte é sempre para cima e a direção do sol é o próprio ângulo.
function porSol(caixa, sol) {
  const el = criar("div", { class: "sol-no-mapa", "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="-60 -60 120 220" width="120" height="220"><g class="feixe"><path d="M-17 28V64M0 32V80M17 28V64"/><path d="m-22 57 5 8 5-8M-5 73l5 8 5-8M12 57l5 8 5-8"/></g><circle r="16"/></svg>`;
  caixa.append(el);
  solzinho = { el, caixa, angulo: sol.direcao, olheiro: new ResizeObserver(() => moverSol(sol)) };
  solzinho.olheiro.observe(caixa);
  moverSol(sol);
}
function moverSol(sol) {
  const { el, caixa } = solzinho, z = tela(), [x, y] = [caixa.clientWidth / 2 - 30 * z, caixa.clientHeight / 2 - 30 * z];
  el.hidden = !temSolNoCeu(sol);
  if (el.hidden) return;
  // Vai pelo caminho mais curto: de 350 para 10 graus são 20, não 340.
  solzinho.angulo += ((sol.direcao - solzinho.angulo + 540) % 360) - 180;
  const r = solzinho.angulo * Math.PI / 180, [dx, dy] = [Math.sin(r), -Math.cos(r)];
  const alcance = Math.min(x / Math.max(1e-6, Math.abs(dx)), y / Math.max(1e-6, Math.abs(dy)));
  el.style.transform = `translate(${dx * alcance}px,${dy * alcance}px) rotate(${solzinho.angulo}deg) scale(${z})`;
  // Quase a pino, a luz vem de cima: raios de lado enganariam.
  el.toggleAttribute("data-a-pino", sol.altura > A_PINO);
}

/* ---------- mapa ---------- */
/** Seta que mostra para onde o ônibus vai. */
function seta() {
  const c = Object.assign(document.createElement("canvas"), { width: 24, height: 24 }), g = c.getContext("2d");
  Object.assign(g, { strokeStyle: "#fff", lineWidth: 4.5, lineCap: "round", lineJoin: "round" });
  g.stroke(new Path2D("M8 5l8 7-8 7"));
  return g.getImageData(0, 0, 24, 24);
}

function pintarViagem(viagem) {
  const caixa = mapa.getContainer();
  for (const [k, x] of [["--pino", viagem?.cor], ["--pino-tinta", viagem?.tinta]]) if (x) caixa.style.setProperty(k, x); else caixa.style.removeProperty(k);
  if (!mapa.getLayer("contorno")) return;
  mapa.setPaintProperty("contorno", "line-color", viagem?.cor ?? "#fff");
  mapa.setLayoutProperty("contorno", "visibility", viagem ? "visible" : "none");
}

/** Troca as cores e a posição do sol sem abrir o mapa de novo. Devolve false se não há mapa pronto. @param {Cena} cena */
export function atualizarMapa(cena) {
  const fonte = mapa?.getSource("trajeto");
  if (!fonte) return false;
  fonte.setData(linhasPorLado(cena.pedacos));
  pintarViagem(cena.viagem);
  solzinho.olheiro.disconnect();
  solzinho.olheiro = new ResizeObserver(() => moverSol(cena.sol));
  solzinho.olheiro.observe(solzinho.caixa);
  moverSol(cena.sol);
  return true;
}

/** Espaço em volta do trajeto. Do lado do sol cabe também o desenho dele. */
function folga(sol) {
  const r = sol.direcao * Math.PI / 180, dx = temSolNoCeu(sol) ? Math.sin(r) : 0, dy = temSolNoCeu(sol) ? -Math.cos(r) : 0;
  const de = (forca, base) => Math.round((base + 44 * Math.max(0, forca)) * tela());
  return { top: de(-dy, 52), bottom: de(dy, 48), left: de(-dx, 40), right: de(dx, 40) };
}

/** As fontes do mapa ficam em texto logo abaixo dele, no index.html. @param {HTMLElement} caixa @param {Cena} cena @param {() => boolean} aindaVale evita abrir o mapa de uma viagem que já mudou */
export async function abrirMapa(caixa, cena, aindaVale) {
  const gl = await carregar();
  if (!aindaVale()) return;
  fecharMapa();
  const limites = new gl.LngLatBounds();
  for (const p of [...cena.pedacos.flatMap((x) => x.pontos), ...cena.pinos.map((x) => x.lugar)]) limites.extend([p.lon, p.lat]);
  const m = new gl.Map({
    container: caixa, style: ESTILO, bounds: limites, fitBoundsOptions: { padding: folga(cena.sol), maxZoom: 16 },
    cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, attributionControl: false, fadeDuration: parado() ? 0 : 300,
    locale: {
      "NavigationControl.ZoomIn": "Aproximar", "NavigationControl.ZoomOut": "Afastar", "Map.Title": "Mapa do trajeto",
      "CooperativeGesturesHandler.WindowsHelpText": "Ctrl e roda do mouse aproximam",
      "CooperativeGesturesHandler.MacHelpText": "⌘ e roda do mouse aproximam",
      "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
    },
  });
  mapa = m;
  m.touchZoomRotate.disableRotation();
  // Embaixo à esquerda: no Rio o sol quase nunca vem do sudoeste, então o desenho dele não fica atrás dos botões.
  m.addControl(new gl.NavigationControl({ showCompass: false }), "bottom-left");
  for (const { texto, lugar, ancora = "bottom" } of cena.pinos) new gl.Marker({ element: criar("div", { class: "pino" }, texto), anchor: ancora }).setLngLat([lugar.lon, lugar.lat]).addTo(m);
  porSol(caixa, cena.sol);
  pintarViagem(cena.viagem);
  // Só o estilo é indispensável. Um pedaço de mapa que falhe depois não derruba o resto.
  await new Promise((certo, errado) => {
    const limite = setTimeout(() => errado(new Error("O mapa demorou demais")), 20000);
    const falhou = (e) => { clearTimeout(limite); errado(e.error); };
    m.once("error", falhou);
    m.once("style.load", () => { clearTimeout(limite); m.off("error", falhou); m.on("error", (e) => console.warn("Mapa:", e.error)); certo(); });
  });
  if (mapa !== m) return;
  m.addSource("trajeto", { type: "geojson", data: linhasPorLado(cena.pedacos) });
  m.addImage("seta", seta(), { pixelRatio: 2 });
  const layout = { "line-join": "round", "line-cap": "round" }, andando = ["==", ["get", "lado"], "andando"];
  const camada = (id, filter, paint) => m.addLayer({ id, type: "line", source: "trajeto", filter, layout, paint });
  const z = tela();
  const largura = (n) => ["interpolate", ["linear"], ["zoom"], 10, n * 0.7 * z, 15, n * 1.25 * z];
  camada("contorno", ["!", andando], { "line-color": "#fff", "line-width": largura(17) });
  camada("borda", ["!", andando], { "line-color": "#fff", "line-width": largura(10) });
  camada("borda-a-pe", andando, { "line-color": "#fff", "line-width": largura(7) });
  for (const [lado, t] of Object.entries(TRACOS)) {
    const so = ["==", ["get", "lado"], lado];
    camada(lado, so, { "line-color": t.cor, "line-width": largura(t.pontilhado ? 4 : 6), ...(t.pontilhado && { "line-dasharray": [0, 1.8] }) });
    if (t.miolo) camada(`${lado}-miolo`, so, { "line-color": "#fff", "line-width": largura(1.4) });
  }
  m.addLayer({ id: "setas", type: "symbol", source: "trajeto", filter: ["!", andando], layout: { "symbol-placement": "line", "symbol-spacing": 90 * z, "icon-image": "seta", "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.55 * z, 15, 0.85 * z] } });
  pintarViagem(cena.viagem);
}
