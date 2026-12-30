// @ts-check
// De onde o sol vem, em palavras. O desenho no mapa diz o mesmo.

/** @typedef {import("./calculo.js").Sol} Sol */

const LADOS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];
/** Com a refração e o tamanho do disco, o sol some abaixo disto. */
const NO_HORIZONTE = -0.8;

/** Altura, em graus, em que o sol já bate mais no teto do que nas janelas. */
export const A_PINO = 80;

/** @param {Sol} sol */
export const temSolNoCeu = (sol) => sol.altura > NO_HORIZONTE;

/** @param {Sol} sol @param {string} hora "08:00" @returns {string} */
export function descreverSol(sol, hora) {
  const as = `${/^0?1:/.test(hora) ? "À" : "Às"} ${hora}`;
  if (!temSolNoCeu(sol)) return `${as} o sol ${hora < "12:00" ? "ainda não nasceu" : "já se pôs"}.`;
  if (sol.altura > A_PINO) return `${as} o sol está quase a pino, então bate mais no teto do que nas janelas.`;
  const lado = LADOS[Math.round(sol.direcao / 45) % 8];
  const altura = sol.altura < 5 ? "quase no horizonte" : sol.altura < 25 ? "baixo no céu" : sol.altura < 60 ? "a meia altura" : "alto no céu";
  return `${as} o sol vem do ${lado}, ${altura}.`;
}
