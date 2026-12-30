// @ts-check
// Lê os arquivos de docs/dados, gerados por scripts/gerar-dados.mjs, e monta os pontos da viagem.
import { distancia } from "./calculo.js";

/**
 * @typedef {import("./calculo.js").Lugar} Lugar
 * @typedef {import("./calculo.js").Ponto} Ponto
 * @typedef {{id:string, numero:string, nome:string, outro:string, estimada:string, fonte:string, rotas:string[]}} Linha  estimada é a data, se o trajeto não veio do GTFS; fonte é "mapa" ou vazio (GPS)
 * @typedef {{nome:string, vertice:number, t:number}} Parada  vertice é a posição da parada no traçado
 * @typedef {{destino:string, circular:boolean, paradas:Parada[], tracado:Lugar[]}} Sentido
 * @typedef {Lugar & {nome:string, bairro:string}} Local
 */

/** Velocidade média das viagens no horário da Prefeitura, em metros por segundo. */
const VELOCIDADE = 22 / 3.6;
/** O ônibus não vai reto: anda mais que a distância entre os pontos. */
const VOLTAS = 1.4;

/** @param {string} arquivo */
async function ler(arquivo) {
  const r = await fetch(new URL(`dados/${arquivo}`, import.meta.url));
  if (!r.ok) throw new Error(`${arquivo}: ${r.status}`);
  return r.json();
}

/** @returns {Promise<{arquivo:string, validoAte:string, linhas:Linha[]}>} */
export async function lerLinhas() {
  const d = await ler("linhas.json");
  return { ...d, linhas: d.linhas.map((/** @type {[string,string,string,string,string?,string?,string[]?]} */ [id, numero, nome, outro, estimada = "", fonte = "", rotas = []]) => ({ id, numero, nome, outro, estimada, fonte, rotas })) };
}

/** @returns {Promise<Local[]>} */
export async function lerLocais() {
  const lista = await ler("locais.json");
  return lista.map((/** @type {[string,string,number,number]} */ [nome, bairro, lat, lon]) => ({ nome, bairro, lat: lat / 1e5, lon: lon / 1e5 }));
}

/** @param {any} s @returns {Sentido} */
export function abrirSentido(s) {
  let [lat, lon] = [0, 0];
  const tracado = [];
  for (let i = 0; i < s.tracado.length; i += 2) {
    lat += s.tracado[i];
    lon += s.tracado[i + 1];
    tracado.push({ lat: lat / 1e5, lon: lon / 1e5 });
  }
  const paradas = s.paradas.map((/** @type {[string,number,number]} */ [nome, vertice, t]) => ({ nome, vertice, t }));
  return { destino: s.destino, circular: s.circular, paradas, tracado };
}

/** O código da Prefeitura diz o tipo. @param {string} id @returns {"BRT"|"Executivo"|""} */
export const tipoDaLinha = (id) => (id.startsWith("2000") ? "BRT" : /^E\d/.test(id) ? "Executivo" : "");
const APELIDOS = { BRT: ["brt"], Executivo: ["frescao", "executivo"], "": [] };
/** Busca por "brt", "brt 22" ou "frescao". Devolve o que sobra depois do tipo, ou null se o termo não fala do tipo desta linha. @param {string} id @param {string} termo sem acento */
export function buscaPorTipo(id, termo) {
  for (const a of APELIDOS[tipoDaLinha(id)]) {
    if (termo.startsWith(a)) return termo.slice(a.length).trim();
    if (termo.length > 2 && a.startsWith(termo)) return "";
  }
  return null;
}

/**
 * Acha a linha pelo código e pelo número que vêm da busca de caminhos, que podem ser os antigos.
 * @param {Linha[]} linhas @param {string} rota @param {string} numero @returns {Linha|undefined}
 */
export const acharLinha = (linhas, rota, numero) => linhas.find((l) => l.id === rota) ?? linhas.find((l) => l.rotas.includes(rota))
  ?? linhas.find((l) => l.fonte === "mapa" && numero !== "" && (l.numero === numero || l.outro === numero));

/** @param {string} id @returns {Promise<Sentido[]>} */
export async function lerSentidos(id) {
  return (await ler(`linha/${encodeURIComponent(id)}.json`)).map(abrirSentido);
}

/** Paradas em que dá para descer. Em linha circular, a viagem pode passar pelo ponto final e continuar.
 * @param {Sentido} s @param {number} embarque @returns {number[]} */
export function desembarques(s, embarque) {
  const depois = s.paradas.map((_, i) => i).slice(embarque + 1);
  return s.circular ? [...depois, ...s.paradas.map((_, i) => i).slice(1, embarque)] : depois;
}

/** Pontos entre duas paradas, com o tempo distribuído pela distância. @param {Sentido} s @param {number} de @param {number} ate @returns {Ponto[]} */
function recorte(s, de, ate) {
  /** @type {Ponto[]} */ const pontos = [];
  for (let p = de; p < ate; p++) {
    const [a, b] = [s.paradas[p], s.paradas[p + 1]];
    const v = s.tracado.slice(a.vertice, b.vertice + 1);
    const metros = v.map((q, i) => (i ? distancia(v[i - 1], q) : 0));
    const total = metros.reduce((x, y) => x + y, 0);
    let andado = 0;
    v.forEach((q, i) => {
      andado += metros[i];
      if (i || !pontos.length) pontos.push({ ...q, t: a.t + (total ? andado / total : 0) * (b.t - a.t) });
    });
  }
  return pontos;
}

/** @param {Sentido} s @param {number} embarque @param {number} desembarque @returns {Ponto[]} */
export function pontosDaLinha(s, embarque, desembarque) {
  if (desembarque > embarque) return recorte(s, embarque, desembarque);
  const inicio = recorte(s, embarque, s.paradas.length - 1);
  const fim = inicio[inicio.length - 1]?.t ?? s.paradas[embarque].t;
  const resto = recorte(s, 0, desembarque).map((p) => ({ ...p, t: p.t - s.paradas[0].t + fim }));
  return [...inicio, ...resto.slice(inicio.length ? 1 : 0)];
}

/** Viagem em linha reta, para quando não se sabe a linha. @param {Lugar} de @param {Lugar} para @returns {Ponto[]} */
export function pontosEmReta(de, para) {
  const segundos = distancia(de, para) * VOLTAS / VELOCIDADE;
  const partes = Math.max(1, Math.ceil(segundos / 120));
  return Array.from({ length: partes + 1 }, (_, i) => ({
    lat: de.lat + (para.lat - de.lat) * i / partes,
    lon: de.lon + (para.lon - de.lon) * i / partes,
    t: segundos * i / partes,
  }));
}

/** Lugar de uma parada. @param {Sentido} s @param {number} i @returns {Lugar} */
export const lugarDaParada = (s, i) => s.tracado[s.paradas[i].vertice];

/** Parada mais perto de um lugar, entre as possíveis. @param {Sentido} s @param {number[]} indices @param {Lugar} lugar @returns {{i:number, metros:number}|null} */
export function paradaMaisPerto(s, indices, lugar) {
  return indices.map((i) => ({ i, metros: distancia(lugarDaParada(s, i), lugar) }))
    .reduce((/** @type {{i:number, metros:number}|null} */ a, b) => (!a || b.metros < a.metros ? b : a), null);
}

/**
 * Trecho da linha que sobe e desce perto destes dois lugares, o mais perto dos dois. Em empate, o mais curto.
 * @param {Sentido[]} sentidos @param {Lugar} de @param {Lugar} ate @param {number} raio em metros
 * @returns {{sentido:number, de:number, ate:number}|null}
 */
export function trechoPerto(sentidos, de, ate, raio) {
  let melhor = null, menor = Infinity;
  sentidos.forEach((s, k) => {
    const perto = (/** @type {Lugar} */ l) => s.paradas.map((_, i) => ({ i, metros: distancia(lugarDaParada(s, i), l) })).filter((p) => p.metros <= raio);
    const descidas = perto(ate);
    for (const a of perto(de)) {
      const possiveis = desembarques(s, a.i);
      for (const b of descidas) {
        const custo = a.metros + b.metros + (b.i > a.i ? b.i - a.i : s.paradas.length + b.i - a.i) * 0.5;
        if (custo < menor && possiveis.includes(b.i)) { menor = custo; melhor = { sentido: k, de: a.i, ate: b.i }; }
      }
    }
  });
  return melhor;
}

/** Paradas da viagem com o tempo desde o embarque. @param {Sentido} s @param {number} de @param {number} ate @returns {{nome:string, t:number}[]} */
export function paradasDaViagem(s, de, ate) {
  const trecho = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ soma) => s.paradas.slice(a, b + 1).map((p) => ({ nome: p.nome, t: p.t - s.paradas[a].t + soma }));
  if (ate > de) return trecho(de, ate, 0);
  const inicio = trecho(de, s.paradas.length - 1, 0);
  return [...inicio, ...trecho(0, ate, inicio[inicio.length - 1].t).slice(1)];
}

/** Até onde a pessoa aceita andar para pegar a volta, em metros. */
const PERTO_DA_VOLTA = 600;
/**
 * Viagem de volta: sobe perto de onde desceu e desce perto de onde subiu, na opção mais rápida.
 * @param {Sentido[]} sentidos @param {number} sentido @param {number} de @param {number} ate
 * @returns {{sentido:number, de:number, ate:number}|null} null se a linha não volta por perto
 */
export function viagemDeVolta(sentidos, sentido, de, ate) {
  const [origem, destino] = [lugarDaParada(sentidos[sentido], de), lugarDaParada(sentidos[sentido], ate)];
  if (distancia(origem, destino) < PERTO_DA_VOLTA) return null;
  let melhor = null, menor = Infinity;
  sentidos.forEach((s, k) => {
    const perto = (/** @type {Lugar} */ l) => s.paradas.map((_, i) => ({ i, metros: distancia(lugarDaParada(s, i), l) })).filter((p) => p.metros <= PERTO_DA_VOLTA);
    const chegadas = perto(origem);
    for (const a of perto(destino)) {
      const possiveis = desembarques(s, a.i);
      for (const b of chegadas) {
        if (!possiveis.includes(b.i)) continue;
        const total = s.paradas[s.paradas.length - 1].t - s.paradas[0].t;
        const viagem = s.paradas[b.i].t - s.paradas[a.i].t + (b.i > a.i ? 0 : total);
        const custo = viagem + (a.metros + b.metros) * 2; // andar custa mais que ficar sentado
        if (custo < menor) { menor = custo; melhor = { sentido: k, de: a.i, ate: b.i }; }
      }
    }
  });
  return melhor;
}
