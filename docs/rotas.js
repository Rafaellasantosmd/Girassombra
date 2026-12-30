// @ts-check
// Caminhos de um lugar a outro e busca de endereço, pela Transitous (transitous.org), um serviço voluntário.
// Regras deles: só consultar quando a pessoa pede, nunca a cada tecla, e reaproveitar respostas recentes.
import { calcularViagem, distancia } from "./calculo.js";

/**
 * @typedef {import("./calculo.js").Lugar} Lugar
 * @typedef {import("./calculo.js").Ponto} Ponto
 * @typedef {import("./calculo.js").Resultado} Resultado
 * @typedef {Lugar & {nome:string}} Parada
 * @typedef {{tipo:"andar", minutos:number, pontos:Lugar[]}} Andar
 * @typedef {Object} Conducao  um ônibus ou BRT, do embarque ao desembarque
 * @property {"conducao"} tipo
 * @property {string} rota       route_id da Prefeitura
 * @property {string} numero
 * @property {string} veiculo    "Ônibus", "BRT", "Executivo"...
 * @property {string} destino    o que aparece no letreiro
 * @property {Parada} de
 * @property {Parada} ate
 * @property {Date} saida
 * @property {Date} chegada
 * @property {Ponto[]} pontos
 * @property {{nome:string, t:number}[]} paradas
 * @property {Resultado|null} sol  null se não dá para dizer o lado
 * @typedef {{saida:Date, chegada:Date, minutos:number, andando:number, trocas:number, solMinutos:number, pernas:(Andar|Conducao)[]}} Caminho
 */

const API = "https://api.transitous.org/api";
const DEZ_MINUTOS = 6e5;
/** Cada troca de ônibus pesa como estes minutos na ordem da lista: menos troca é menos chance de dar errado. */
const PESO_DA_TROCA = 5;

/** @type {Map<string, {em:number, resposta:Promise<any>}>} */
const recentes = new Map();
/** O serviço recusou por excesso de pedidos. */
export class Cheio extends Error {}
/** Depois de uma recusa, espera um minuto antes de pedir de novo, para não piorar. */
const PAUSA = 6e4;
let parado = 0;
/** @param {string} caminho @param {Record<string,string>} q */
function pedir(caminho, q) {
  const url = `${API}/${caminho}?${new URLSearchParams(q)}`, antes = recentes.get(url);
  if (antes && Date.now() - antes.em < DEZ_MINUTOS) return antes.resposta;
  if (Date.now() < parado) return Promise.reject(new Cheio("Transitous: em pausa"));
  const resposta = fetch(url, { signal: AbortSignal.timeout?.(20000) }).then((r) => {
    if (r.status === 429 || r.status === 503) { parado = Date.now() + PAUSA; throw new Cheio(`Transitous: ${r.status}`); }
    if (!r.ok) throw new Error(`Transitous: ${r.status}`);
    return r.json();
  });
  recentes.set(url, { em: Date.now(), resposta });
  resposta.catch(() => recentes.delete(url));
  if (recentes.size > 30) recentes.delete(/** @type {string} */ (recentes.keys().next().value));
  return resposta;
}

/* ---------- endereço ---------- */
/** @typedef {Lugar & {nome:string, bairro:string, achado:true}} Achado */
/** A busca devolve o nome com sobras, como "Rua do Catete 202,  -". @param {string} n */
const limpar = (n) => n.replace(/[\s,-]+$/, "").trim();

/** Só o município do Rio, sem repetir o mesmo lugar. @param {any[]} lista @returns {Achado[]} */
export function lerAchados(lista) {
  /** @type {Achado[]} */ const bons = [];
  for (const x of lista) {
    const areas = /** @type {{name:string, adminLevel:number}[]} */ (x.areas ?? []);
    if (!areas.some((a) => a.adminLevel === 8 && a.name === "Rio de Janeiro")) continue;
    const bairro = areas.filter((a) => a.adminLevel === 10).at(-1)?.name ?? "";
    const a = /** @type {Achado} */ ({ nome: limpar(x.name), bairro, lat: x.lat, lon: x.lon, achado: true });
    if (a.nome && !bons.some((b) => b.nome === a.nome && distancia(a, b) < 400)) bons.push(a);
  }
  return bons.slice(0, 8);
}
const semAcento = (/** @type {string} */ t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const COMUNS = new Set("rua avenida av estrada praca largo travessa ladeira rodovia de do da dos das e o a".split(" "));
/**
 * A busca completa a lista com nomes só parecidos, como "Rua dos Abacates" para "Rua do Catete".
 * Fica quem tem alguma palavra do que foi escrito. Se ninguém tem, foi erro de digitação e fica tudo.
 * @param {string} texto @param {Achado[]} lista
 */
export function soParecidos(texto, lista) {
  const palavras = semAcento(texto).split(/[^a-z0-9]+/).filter((p) => p.length > 1 && !COMUNS.has(p) && !/^\d+$/.test(p));
  const bons = lista.filter((a) => palavras.some((p) => semAcento(a.nome).includes(p)));
  return bons.length ? bons : lista;
}
/** @param {string} texto @returns {Promise<Achado[]>} */
export async function buscarEndereco(texto) {
  return soParecidos(texto, lerAchados(await pedir("v1/geocode", { text: texto.trim().replace(/\s+/g, " "), language: "pt", place: "-22.91,-43.3", placeBias: "5", numResults: "20", min: "-23.09,-43.09", max: "-22.74,-43.80" })));
}

/* ---------- caminhos ---------- */
/** Abre a geometria compactada (polyline do Google). @param {string} texto @param {number} casas @returns {Lugar[]} */
export function abrirPolilinha(texto, casas) {
  const f = 10 ** casas, pontos = [];
  let [i, lat, lon] = [0, 0, 0];
  const numero = () => {
    let [r, passo, b] = [0, 0, 0];
    do { b = texto.charCodeAt(i++) - 63; r += (b & 31) * 2 ** passo; passo += 5; } while (b >= 32);
    return r % 2 ? -(r + 1) / 2 : r / 2;
  };
  while (i < texto.length) { lat += numero(); lon += numero(); pontos.push({ lat: lat / f, lon: lon / f }); }
  return pontos;
}

/**
 * Encaixa as paradas no traçado, na ordem, com a menor distância total. Assim uma linha que passa duas vezes
 * pela mesma rua não confunde a ida com a volta.
 * @param {Lugar[]} tracado @param {Lugar[]} paradas @returns {number[]} vértice de cada parada
 */
export function encaixar(tracado, paradas) {
  const n = tracado.length;
  let custo = tracado.map((v) => distancia(v, paradas[0]));
  /** @type {Int32Array[]} */ const veio = [];
  for (const p of paradas.slice(1)) {
    const origem = new Int32Array(n), novo = new Array(n);
    let melhor = 0;
    for (let v = 0; v < n; v++) {
      if (custo[v] < custo[melhor]) melhor = v;
      origem[v] = melhor;
      novo[v] = custo[melhor] + distancia(tracado[v], p);
    }
    veio.push(origem);
    custo = novo;
  }
  let v = custo.reduce((m, c, i) => (c < custo[m] ? i : m), 0);
  const r = [v];
  for (let k = veio.length - 1; k >= 0; k--) { v = veio[k][v]; r.unshift(v); }
  return r;
}

/**
 * Traçado com o tempo de cada ponto. O horário vem em minutos cheios, então várias paradas têm a mesma hora:
 * vale a primeira de cada minuto, e o tempo entre elas é dividido pela distância.
 * @param {Lugar[]} tracado @param {(Lugar & {t:number})[]} paradas em segundos desde o embarque @returns {Ponto[]}
 */
export function comTempo(tracado, paradas) {
  const onde = encaixar(tracado, paradas), fim = paradas.length - 1, total = Math.max(60, paradas[fim].t);
  const marcos = [{ v: onde[0], t: 0 }];
  for (let i = 1; i < fim; i++) {
    const u = marcos[marcos.length - 1];
    if (paradas[i].t > u.t && paradas[i].t < total && onde[i] > u.v && onde[i] < onde[fim]) marcos.push({ v: onde[i], t: paradas[i].t });
  }
  marcos.push({ v: onde[fim], t: total });
  /** @type {Ponto[]} */ const pontos = [{ ...tracado[onde[0]], t: 0 }];
  for (let k = 1; k < marcos.length; k++) {
    const [a, b] = [marcos[k - 1], marcos[k]], metros = [0];
    for (let i = a.v + 1; i <= b.v; i++) metros.push(metros[metros.length - 1] + distancia(tracado[i - 1], tracado[i]));
    const soma = metros[metros.length - 1];
    for (let i = a.v + 1; i <= b.v; i++) pontos.push({ ...tracado[i], t: a.t + (soma ? metros[i - a.v] / soma : 1) * (b.t - a.t) });
  }
  return pontos;
}

const VEICULOS = /** @type {Record<string,string>} */ ({ BUS: "Ônibus", COACH: "Executivo", TRAM: "VLT", SUBWAY: "Metrô", RAIL: "Trem", SUBURBAN: "Trem", REGIONAL_RAIL: "Trem", FERRY: "Barca" });
/** @param {any} l @returns {Conducao} */
function lerConducao(l) {
  const saida = new Date(l.startTime), chegada = new Date(l.endTime);
  const lugar = (/** @type {any} */ p) => ({ nome: limpar(p.name).replace(/^Ponto Final:\s*/, "").replace(/^BRS [\d,I ]+:\s*/, "").replace(/\s*::\s*/g, ", "), lat: p.lat, lon: p.lon });
  const paradas = [{ ...lugar(l.from), t: 0 },
    ...(l.intermediateStops ?? []).map((/** @type {any} */ p) => ({ ...lugar(p), t: (Date.parse(p.arrival ?? p.departure) - saida.getTime()) / 1000 })),
    { ...lugar(l.to), t: (chegada.getTime() - saida.getTime()) / 1000 }];
  const tracado = abrirPolilinha(l.legGeometry?.points ?? "", l.legGeometry?.precision ?? 6);
  const pontos = tracado.length > 1 ? comTempo(tracado, paradas) : [];
  // Só ônibus: trem, metrô e VLT precisam saber o que é túnel, e a Transitous ainda não tem esses dados do Rio.
  const temLado = ["BUS", "COACH"].includes(l.mode) && pontos.length > 1;
  return {
    tipo: "conducao", rota: String(l.routeId ?? "").replace(/^br-rio-de-janeiro_/, ""), numero: l.routeShortName ?? "",
    veiculo: l.routeType === 702 ? "BRT" : VEICULOS[l.mode] ?? "Transporte", destino: l.headsign ?? "",
    de: paradas[0], ate: paradas[paradas.length - 1], saida, chegada, pontos, paradas: paradas.map(({ nome, t }) => ({ nome, t })),
    sol: temLado ? calcularViagem(pontos, saida) : null,
  };
}

/** Minutos de sol direto mesmo sentando do melhor lado. @param {Conducao} c */
const solNoMelhorLado = (c) => (c.sol ? Math.min(c.sol.sol.esquerdo, c.sol.sol.direito) * (c.chegada.getTime() - c.saida.getTime()) / 6e4 : 0);

/** Minutos de sol somando todos os ônibus. @param {{pernas:(Andar|Conducao)[]}} c */
export const solDoCaminho = (c) => c.pernas.reduce((s, p) => s + (p.tipo === "conducao" ? solNoMelhorLado(p) : 0), 0);

/** @param {any} dados @param {number} [limite] @returns {Caminho[]} do melhor para o pior, sem repetir a mesma sequência de linhas */
export function lerCaminhos(dados, limite = 5) {
  /** @type {Map<string, Caminho>} */ const unicos = new Map();
  for (const i of dados.itineraries ?? []) {
    /** @type {(Andar|Conducao)[]} */ const pernas = i.legs.map((/** @type {any} */ l) => (l.mode === "WALK"
      ? { tipo: "andar", minutos: Math.round(l.duration / 60), pontos: abrirPolilinha(l.legGeometry?.points ?? "", l.legGeometry?.precision ?? 6) } : lerConducao(l)));
    const conducoes = /** @type {Conducao[]} */ (pernas.filter((p) => p.tipo === "conducao"));
    if (!conducoes.length) continue;
    const [saida, chegada] = [new Date(i.startTime), new Date(i.endTime)];
    const c = { saida, chegada, minutos: Math.round((chegada.getTime() - saida.getTime()) / 6e4), trocas: conducoes.length - 1, pernas,
      andando: pernas.reduce((s, p) => s + (p.tipo === "andar" ? p.minutos : 0), 0), solMinutos: solDoCaminho({ pernas }) };
    const chave = conducoes.map((x) => x.numero).join(">"), outro = unicos.get(chave);
    if (!outro || c.chegada < outro.chegada) unicos.set(chave, c);
  }
  const custo = (/** @type {Caminho} */ c) => c.chegada.getTime() / 6e4 + c.trocas * PESO_DA_TROCA;
  return [...unicos.values()].sort((a, b) => custo(a) - custo(b)).slice(0, limite);
}

/** O caminho com menos sol, se a diferença para todos os outros for de 3 minutos ou mais. Se falta saber o sol de algum, não compara. @param {Caminho[]} l @returns {Caminho|null} */
export function menosSol(l) {
  if (l.some((c) => c.pernas.some((p) => p.tipo === "conducao" && !p.sol))) return null;
  const [a, b] = [...l].sort((x, y) => x.solMinutos - y.solMinutos);
  return b && b.solMinutos - a.solMinutos >= 3 ? a : null;
}

/** @param {Lugar} de @param {Lugar} para @param {Date} quando @returns {Promise<Caminho[]>} */
export async function buscarCaminhos(de, para, quando) {
  const lugar = (/** @type {Lugar} */ l) => `${l.lat.toFixed(5)},${l.lon.toFixed(5)}`;
  // De 5 em 5 minutos, para reaproveitar a resposta quando a pessoa volta e procura de novo.
  const hora = new Date(Math.floor(quando.getTime() / 3e5) * 3e5);
  const dados = await pedir("v6/plan", { fromPlace: lugar(de), toPlace: lugar(para), time: hora.toISOString(), numItineraries: "8", maxTransfers: "3", detailedTransfers: "false" });
  // O arredondamento pode trazer um ônibus que acabou de sair.
  return lerCaminhos({ itineraries: (dados.itineraries ?? []).filter((/** @type {any} */ i) => Date.parse(i.startTime) >= quando.getTime() - 6e4) });
}
