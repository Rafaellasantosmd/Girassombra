// @ts-check
// Responde "e se fosse em outra hora?". Só contas, em cima de calculo.js.
import { calcularViagem } from "./calculo.js";

/**
 * @typedef {import("./calculo.js").Ponto} Ponto
 * @typedef {import("./calculo.js").Resultado["lado"]} Lado
 */

/** O Rio não tem horário de verão desde 2019. @param {string} local "2026-12-30T08:00" no relógio do Rio */
export const noRio = (local) => new Date(`${local}:00-03:00`);
const doisDigitos = (/** @type {number} */ n) => String(n).padStart(2, "0");

/** Lado para cada hora cheia do dia. @param {Ponto[]} pontos @param {string} dia "2026-12-30" @returns {{hora:string, lado:Lado}[]} */
export function ladosDoDia(pontos, dia, de = 5, ate = 18) {
  return Array.from({ length: ate - de + 1 }, (_, i) => {
    const hora = `${doisDigitos(de + i)}:00`;
    return { hora, lado: calcularViagem(pontos, noRio(`${dia}T${hora}`)).lado };
  });
}

/**
 * Até que horas a resposta continua a mesma, saindo no mesmo dia. Devolve null se não muda até a noite.
 * @param {Ponto[]} pontos @param {string} local @param {Lado} lado @returns {{hora:string, lado:Lado}|null}
 */
export function mudaQuando(pontos, local, lado) {
  const [dia, hora] = local.split("T");
  const [h, m] = hora.split(":").map(Number);
  for (let t = (Math.floor((h * 60 + m) / 15) + 1) * 15; t < 24 * 60; t += 15) {
    const outra = `${doisDigitos(Math.floor(t / 60))}:${doisDigitos(t % 60)}`;
    const novo = calcularViagem(pontos, noRio(`${dia}T${outra}`)).lado;
    if (novo !== lado) return { hora: outra, lado: novo };
  }
  return null;
}

/**
 * Compara com o começo do inverno ou do verão, o que estiver mais longe da data. Devolve null se o lado é o mesmo.
 * @param {Ponto[]} pontos @param {string} local @param {Lado} lado @returns {{mes:"junho"|"dezembro", lado:Lado}|null}
 */
export function naOutraEpoca(pontos, local, lado) {
  const [data, hora] = local.split("T");
  const [ano, mes] = data.split("-").map(Number);
  const inverno = mes >= 4 && mes <= 9;
  const outro = calcularViagem(pontos, noRio(`${ano}-${inverno ? "12" : "06"}-21T${hora}`)).lado;
  return outro === lado ? null : { mes: inverno ? "dezembro" : "junho", lado: outro };
}
