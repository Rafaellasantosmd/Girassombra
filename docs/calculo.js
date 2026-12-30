// @ts-check
// Cálculo do lado do sol. Só contas: não lê arquivo, não mexe na tela.
// Ângulos em graus. Direção: 0 = norte, 90 = leste, 180 = sul, 270 = oeste.

/**
 * @typedef {{lat:number, lon:number}} Lugar
 * @typedef {Lugar & {t:number}} Ponto  lugar com o tempo, em segundos desde a saída
 * @typedef {"esquerdo"|"direito"|"nenhum"} LadoDoSol
 * @typedef {{altura:number, direcao:number}} Sol
 * @typedef {{fracao:number, sol:LadoDoSol}} Trecho  fracao é a parte do tempo de viagem, de 0 a 1
 * @typedef {Object} Resultado
 * @property {"esquerdo"|"direito"|"tanto-faz"|"sem-sol"} lado  onde sentar
 * @property {{esquerdo:number, direito:number}} sol  parte da viagem com sol em cada lado, de 0 a 1
 * @property {Trecho[]} trechos      na ordem da viagem, já sem os trechos muito curtos
 * @property {LadoDoSol[]} segmentos  lado do sol entre cada ponto e o seguinte
 */

const RAD = Math.PI / 180;

/** Abaixo desta altura o sol costuma estar atrás de prédios e morros. */
export const ALTURA_MINIMA = 5;
/** Quanto o sol precisa vir de lado para contar, de 0 a 1. Palpite: falta calibrar em viagens reais. */
export const INCIDENCIA_MINIMA = 0.25;
/** Diferença mínima entre os lados, em parte da viagem, para recomendar um deles. */
export const DIFERENCA_MINIMA = 0.1;
/** Trechos menores que isto são somados ao vizinho na lista mostrada na tela. */
const TRECHO_MINIMO = 0.08;

/**
 * Altura e direção do sol, pelas fórmulas de baixa precisão de Meeus.
 * @param {Date} quando @param {number} lat @param {number} lon @returns {Sol}
 */
export function posicaoDoSol(quando, lat, lon) {
  const dias = quando.getTime() / 86400000 - 10957.5; // desde 1/1/2000, 12h UTC
  const anomalia = (357.5291 + 0.98560028 * dias) * RAD;
  const centro = 1.9148 * Math.sin(anomalia) + 0.02 * Math.sin(2 * anomalia) + 0.0003 * Math.sin(3 * anomalia);
  const longitude = anomalia + (centro + 102.9372 + 0.0000470935 * dias + 180) * RAD;
  const inclinacao = 23.4393 * RAD;
  const declinacao = Math.asin(Math.sin(inclinacao) * Math.sin(longitude));
  const ascensao = Math.atan2(Math.sin(longitude) * Math.cos(inclinacao), Math.cos(longitude));
  const horario = (280.46062 + 360.98564737 * dias + lon) * RAD - ascensao;
  const f = lat * RAD;
  const altura = Math.asin(Math.sin(f) * Math.sin(declinacao) + Math.cos(f) * Math.cos(declinacao) * Math.cos(horario));
  const doSul = Math.atan2(Math.sin(horario), Math.cos(horario) * Math.sin(f) - Math.tan(declinacao) * Math.cos(f));
  return { altura: altura / RAD, direcao: (((doSul / RAD + 180) % 360) + 360) % 360 };
}

/** Direção de a para b. @param {Lugar} a @param {Lugar} b */
export function rumo(a, b) {
  const [f1, f2, dl] = [a.lat * RAD, b.lat * RAD, (b.lon - a.lon) * RAD];
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Por que não há sol nos bancos. @param {Sol} saida @param {Sol} chegada @returns {"antes"|"depois"|"baixo"} */
export function motivoSemSol(saida, chegada) {
  const ABAIXO = -0.8; // a borda de cima do sol some no horizonte
  if (saida.altura > ABAIXO || chegada.altura > ABAIXO) return "baixo";
  return saida.direcao < 180 ? "antes" : "depois";
}

/** Distância em metros. @param {Lugar} a @param {Lugar} b */
export function distancia(a, b) {
  const s = Math.sin((b.lat - a.lat) * RAD / 2) ** 2
    + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((b.lon - a.lon) * RAD / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(s));
}

/** Lado do ônibus em que o sol bate. @param {number} direcaoDoOnibus @param {Sol} sol @returns {LadoDoSol} */
export function ladoDoSol(direcaoDoOnibus, sol) {
  if (sol.altura <= ALTURA_MINIMA) return "nenhum";
  const incidencia = Math.cos(sol.altura * RAD) * Math.sin((sol.direcao - direcaoDoOnibus) * RAD);
  if (incidencia > INCIDENCIA_MINIMA) return "direito";
  if (incidencia < -INCIDENCIA_MINIMA) return "esquerdo";
  return "nenhum";
}

/** @param {Trecho[]} trechos @returns {Trecho[]} */
function juntarCurtos(trechos) {
  const lista = trechos.map((t) => ({ ...t }));
  while (lista.length > 1) {
    const i = lista.reduce((m, t, k) => (t.fracao < lista[m].fracao ? k : m), 0);
    if (lista[i].fracao >= TRECHO_MINIMO) break;
    const vizinho = i === 0 ? 1 : i === lista.length - 1 ? i - 1 : lista[i - 1].fracao >= lista[i + 1].fracao ? i - 1 : i + 1;
    lista[vizinho].fracao += lista[i].fracao;
    lista.splice(i, 1);
    for (let k = lista.length - 1; k > 0; k--) {
      if (lista[k].sol === lista[k - 1].sol) {
        lista[k - 1].fracao += lista[k].fracao;
        lista.splice(k, 1);
      }
    }
  }
  return lista;
}

/** Soma, segmento a segmento, o tempo de sol em cada lado. @param {Ponto[]} pontos @param {Date} saida @returns {Resultado} */
export function calcularViagem(pontos, saida) {
  const total = pontos.length > 1 ? pontos[pontos.length - 1].t - pontos[0].t : 0;
  if (!(total > 0)) throw new RangeError("A viagem precisa de dois pontos e de duração maior que zero.");
  if (Number.isNaN(saida.getTime())) throw new RangeError("Horário de saída inválido.");
  const sol = { esquerdo: 0, direito: 0 };
  /** @type {LadoDoSol[]} */ const segmentos = [];
  /** @type {Trecho[]} */ const trechos = [];
  let temSol = false;
  for (let i = 1; i < pontos.length; i++) {
    const [a, b] = [pontos[i - 1], pontos[i]];
    const meio = ((a.t + b.t) / 2 - pontos[0].t) * 1000;
    const s = posicaoDoSol(new Date(saida.getTime() + meio), a.lat, a.lon);
    if (s.altura > ALTURA_MINIMA) temSol = true;
    const lado = ladoDoSol(rumo(a, b), s);
    const fracao = (b.t - a.t) / total;
    segmentos.push(lado);
    if (lado !== "nenhum") sol[lado] += fracao;
    const ultimo = trechos[trechos.length - 1];
    if (ultimo?.sol === lado) ultimo.fracao += fracao;
    else trechos.push({ fracao, sol: lado });
  }
  const diferenca = sol.esquerdo - sol.direito;
  const lado = !temSol ? "sem-sol" : Math.abs(diferenca) < DIFERENCA_MINIMA ? "tanto-faz" : diferenca > 0 ? "direito" : "esquerdo";
  return { lado, sol, trechos: juntarCurtos(trechos), segmentos };
}
