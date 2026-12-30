// Contas do seletor de cores: ler código hex, converter e dar nome em português. Sem tela, para testar no Node.

/** @typedef {{h:number, s:number, v:number}} HSV matiz de 0 a 360, intensidade e claridade de 0 a 100 */

/**
 * Lê um código com ou sem #, com 6 ou 3 dígitos, em maiúscula ou minúscula e com espaço em volta.
 * @param {string} t
 * @returns {string|null} "#rrggbb", ou null se não for uma cor
 */
export function lerHex(t) {
  const d = /^\s*#?\s*([0-9a-f]{6}|[0-9a-f]{3})\s*;?\s*$/i.exec(t)?.[1].toLowerCase();
  if (!d) return null;
  return `#${d.length === 3 ? [...d].map((x) => x + x).join("") : d}`;
}

/** @param {HSV} cor */
export function hsvParaHex({ h, s, v }) {
  /** @param {number} n */
  const canal = (n) => { const k = (n + h / 60) % 6; return Math.round((v / 100) * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0"); };
  return `#${canal(5)}${canal(3)}${canal(1)}`;
}

/**
 * Cinza não tem matiz e preto não tem intensidade. Nesses casos mantém o que já estava, para a régua não pular.
 * @param {string} hex @param {Partial<HSV>} [antes] @returns {HSV}
 */
export function hexParaHsv(hex, antes = {}) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? antes.h ?? 0 : (60 * (max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) + 360) % 360;
  return { h, s: max ? (d / max) * 100 : antes.s ?? 0, v: max * 100 };
}

const MATIZES = /** @type {[number, string][]} */ ([[12, "vermelho"], [42, "laranja"], [66, "amarelo"], [85, "verde-limão"], [155, "verde"], [190, "turquesa"], [250, "azul"], [292, "roxo"], [346, "rosa"], [361, "vermelho"]]);
/** Nome aproximado, para quem não vê a cor. @param {string} hex */
export function nomeDaCor(hex) {
  const { h, s, v } = hexParaHsv(hex);
  if (v < 20) return "preto";
  if (s < 8) return v > 94 ? "branco" : v > 70 ? "cinza claro" : v > 40 ? "cinza" : "cinza escuro";
  const nome = MATIZES.find(([ate]) => h < ate)?.[1] ?? "vermelho";
  if (nome === "laranja" && v < 68) return v < 40 ? "marrom escuro" : "marrom";
  if (nome === "vermelho" && s < 55 && v > 70) return "rosa claro";
  return v < 50 ? `${nome} escuro` : s < 50 && v > 75 ? `${nome} claro` : nome;
}
