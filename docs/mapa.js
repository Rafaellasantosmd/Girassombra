// Mapa do trajeto. É um complemento: a lista de trechos diz o mesmo em texto.
const VERSAO = "https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl";
const ESTILO = "https://tiles.openfreemap.org/styles/positron";

/** Cada lado tem cor e tipo de linha próprios, para não depender só da cor. */
export const TRACOS = {
  esquerdo: { cor: "#c2410c", tracejado: null, nome: "Sol no lado esquerdo" },
  direito: { cor: "#0b4da2", tracejado: [2, 1], nome: "Sol no lado direito" },
  nenhum: { cor: "#4b5563", tracejado: [0.5, 1], nome: "Sem sol direto" },
};

let biblioteca;
let mapa = null;

function carregar() {
  biblioteca ??= (async () => {
    const css = Object.assign(document.createElement("link"), { rel: "stylesheet", href: `${VERSAO}.css` });
    document.head.append(css);
    return import(`${VERSAO}.mjs`);
  })().catch((e) => { biblioteca = undefined; throw e; });
  return biblioteca;
}

export function fecharMapa() {
  mapa?.remove();
  mapa = null;
}

/** Junta segmentos seguidos do mesmo lado em uma linha só. */
function linhasPorLado(pontos, segmentos) {
  const feicoes = [];
  segmentos.forEach((lado, i) => {
    const fim = [pontos[i + 1].lon, pontos[i + 1].lat];
    const ultima = feicoes.at(-1);
    if (ultima?.properties.lado === lado) ultima.geometry.coordinates.push(fim);
    else feicoes.push({ type: "Feature", properties: { lado }, geometry: { type: "LineString", coordinates: [[pontos[i].lon, pontos[i].lat], fim] } });
  });
  return { type: "FeatureCollection", features: feicoes };
}

/** @param {HTMLElement} caixa @param {() => boolean} aindaVale evita abrir o mapa de uma viagem que já mudou */
export async function abrirMapa(caixa, pontos, segmentos, aindaVale) {
  const gl = await carregar();
  if (!aindaVale()) return;
  fecharMapa();
  const limites = new gl.LngLatBounds();
  for (const p of pontos) limites.extend([p.lon, p.lat]);
  const m = new gl.Map({
    container: caixa, style: ESTILO, bounds: limites, fitBoundsOptions: { padding: 48, maxZoom: 16 },
    cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: false },
    locale: {
      "NavigationControl.ZoomIn": "Aproximar", "NavigationControl.ZoomOut": "Afastar", "Map.Title": "Mapa do trajeto",
      "CooperativeGesturesHandler.WindowsHelpText": "Use Ctrl e a roda do mouse para aproximar",
      "CooperativeGesturesHandler.MacHelpText": "Use ⌘ e a roda do mouse para aproximar",
      "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
    },
  });
  mapa = m;
  m.touchZoomRotate.disableRotation();
  m.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
  const pino = (texto, p, anchor) => new gl.Marker({ element: Object.assign(document.createElement("div"), { className: "pino", textContent: texto }), anchor }).setLngLat([p.lon, p.lat]).addTo(m);
  pino("Sobe", pontos[0], "bottom");
  pino("Desce", pontos.at(-1), "top");
  // Só o estilo é indispensável. Um pedaço de mapa que falhe depois não derruba o resto.
  await new Promise((certo, errado) => {
    const limite = setTimeout(() => errado(new Error("O mapa demorou demais")), 20000);
    const falhou = (e) => { clearTimeout(limite); errado(e.error); };
    m.once("error", falhou);
    m.once("style.load", () => { clearTimeout(limite); m.off("error", falhou); m.on("error", (e) => console.warn("Mapa:", e.error)); certo(); });
  });
  if (mapa !== m) return;
  m.addSource("trajeto", { type: "geojson", data: linhasPorLado(pontos, segmentos) });
  const layout = { "line-join": "round", "line-cap": "butt" };
  m.addLayer({ id: "borda", type: "line", source: "trajeto", layout, paint: { "line-color": "#fff", "line-width": 9 } });
  for (const [lado, t] of Object.entries(TRACOS)) {
    m.addLayer({ id: lado, type: "line", source: "trajeto", filter: ["==", ["get", "lado"], lado], layout,
      paint: { "line-color": t.cor, "line-width": 5, ...(t.tracejado && { "line-dasharray": t.tracejado }) } });
  }
}
