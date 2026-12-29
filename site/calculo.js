// ÚNICO ponto de contato entre o site e o cálculo do sol.
// Hoje devolve um exemplo fixo. O cálculo de verdade entra aqui, sem mudar app.js:
// basta manter a entrada e a saída descritas abaixo e devolver exemplo: false.

/**
 * @typedef {Object} Pedido
 * @property {string} linha        código da linha no GTFS, ex.: "O0636AAA0A"
 * @property {string} sentido      direction_id do GTFS, "0" ou "1"
 * @property {number} embarque     posição do ponto na lista daquele sentido
 * @property {number} desembarque  posição do ponto, sempre maior que embarque
 * @property {string} saida        data e hora com fuso, ex.: "2026-12-30T08:00:00-03:00"
 *
 * @typedef {Object} Trecho
 * @property {number} fracao       parte do tempo de viagem, de 0 a 1 (a soma dá 1)
 * @property {"esquerdo"|"direito"|"nenhum"} sol  lado em que o sol bate
 *
 * @typedef {Object} Resultado
 * @property {"esquerdo"|"direito"|"tanto-faz"|"sem-sol"|"sem-dados"} lado  onde sentar
 * @property {{esquerdo:number, direito:number}} sol  parte da viagem com sol em cada lado, de 0 a 1
 * @property {Trecho[]} trechos    na ordem da viagem
 * @property {boolean} exemplo     true enquanto o resultado não for calculado
 */

/** @param {"esquerdo"|"direito"|"tanto-faz"|"sem-sol"|"sem-dados"} lado @param {[number,string][]} partes @returns {Resultado} */
function exemplo(lado, partes) {
  const trechos = partes.map(([fracao, sol]) => ({ fracao, sol }));
  const soma = (l) => trechos.reduce((s, t) => s + (t.sol === l ? t.fracao : 0), 0);
  return { lado, sol: { esquerdo: soma("esquerdo"), direito: soma("direito") }, trechos, exemplo: true };
}

/** @type {Record<string, Resultado>} */
export const EXEMPLOS = {
  esquerdo: exemplo("esquerdo", [[0.4, "direito"], [0.2, "esquerdo"], [0.25, "direito"], [0.15, "nenhum"]]),
  direito: exemplo("direito", [[0.15, "nenhum"], [0.5, "esquerdo"], [0.15, "direito"], [0.2, "esquerdo"]]),
  "tanto-faz": exemplo("tanto-faz", [[0.3, "direito"], [0.35, "esquerdo"], [0.35, "nenhum"]]),
  "sem-sol": exemplo("sem-sol", [[1, "nenhum"]]),
  "sem-dados": exemplo("sem-dados", []),
};

/** @param {Pedido} pedido @returns {Promise<Resultado>} */
export async function calcularLado(pedido) {
  void pedido; // o exemplo não depende da viagem escolhida
  return EXEMPLOS.esquerdo;
}
