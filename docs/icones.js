// Ícones das viagens guardadas: traço de 2 px em uma caixa de 24.
export const ICONES = {
  casa: ["Casa", "M3 11 12 4l9 7M6 9v11h12V9M10 20v-6h4v6"], livro: ["Estudo", "M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14"],
  maleta: ["Trabalho", "M4 8h16v11H4zM9 8V5h6v3M4 13h16"], praia: ["Praia", "M12 4v16M4 12C4 1 20 1 20 12q-2-2-4 0-2-2-4 0-2-2-4 0-2-2-4 0ZM6 20h12"],
  coracao: ["Alguém especial", "M12 20C5 15 3 11 4 8c1-4 6-4 8 0 2-4 7-4 8 0 1 3-1 7-8 12Z"], sacola: ["Compras", "M5 8h14l1 12H4zM9 10V7a3 3 0 0 1 6 0v3"],
  bola: ["Esporte", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8l4 3-1.5 4.5h-5L8 11ZM12 3v5M16 11l4.5-1M14.5 15.5l2.5 4M9.5 15.5 7 19.5M8 11 3.5 10"],
  saude: ["Saúde", "M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"], musica: ["Música", "M9 18V6l11-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z"],
  comida: ["Comida", "M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 1-4 5-4 9h4"], cafe: ["Café", "M5 9h12v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM17 11h2a2 2 0 0 1 0 5h-2M9 3v3M13 3v3"],
  arvore: ["Parque", "M12 21v-7M12 14c-5 1-8-3-5-6 0-5 10-5 10 0 3 3 0 7-5 6Z"], aviao: ["Viagem", "M12 3c1 0 2 2 2 4v3l7 4v2l-7-2v4l2 2v1l-4-1-4 1v-1l2-2v-4l-7 2v-2l7-4V7c0-2 1-4 2-4Z"],
  pata: ["Bicho", "M12 12c3 0 6 4 5 7-1 2-3 1-5 1s-4 1-5-1c-1-3 2-7 5-7ZM5 11v-1M9 7V6M15 7V6M19 11v-1"], estrela: ["Favorita", "M12 3l2.7 6 6.3.700-4.7 4.3 1.3 6.5L12 17.2 6.4 20.5l1.3-6.5L3 9.7 9.3 9z"],
  lua: ["Noite", "M20 14A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10Z"],
};
import { contraste } from "./temas.js";
export const CORES_VIAGEM = { amarelo: ["Amarelo", "#ffc91f"], laranja: ["Laranja", "#ff7a1a"], rosa: ["Rosa", "#ff5c9e"], roxo: ["Roxo", "#7b2fc0"], azul: ["Azul", "#1b5fd0"], turquesa: ["Turquesa", "#0f8f86"], verde: ["Verde", "#23803a"], preto: ["Preto", "#23202e"] };
const ehHex = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/.test(c);
export const corValida = (c) => Object.hasOwn(CORES_VIAGEM, c) || ehHex(c);
/** Cor da viagem e a cor do texto que se lê em cima dela. @param {string} id nome da lista ou "#rrggbb" */
export function tintasDaViagem(id) {
  const cor = ehHex(id) ? id : (CORES_VIAGEM[id] ?? CORES_VIAGEM.azul)[1];
  return { cor, tinta: contraste("#ffffff", cor) >= 4.5 ? "#ffffff" : "#12181f" };
}
export const desenharIcone = (id) => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"><path d="${(ICONES[id] ?? ICONES.estrela)[1]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
