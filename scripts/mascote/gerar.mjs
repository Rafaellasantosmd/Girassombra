// Gera os arquivos do mascote. Uso: node gerar.mjs <pasta de saída>
import fs from "node:fs"; import { desenharMascote } from "./mascote.mjs";
export const GIRA = { petala: "girassol", corPetala: "#ffc91f", corPetala2: "#ff7a1a", corRosto: "#8a4b22", corFolha: "#2f9e44", oculos: "gatinho", corLente: "#23202e", corArmacao: "#ff5c9e", boca: "deboa", bochecha: "corada", cabeca: "nenhum", corCabeca: "#f0383b", pose: "acenar", mao: "mate", base: "vaso", desenhoBase: "calcadao", corBase: "#ffffff", corDesenho: "#23202e", amigo: "nenhum", borda: true };
const pasta = process.argv[2]; fs.mkdirSync(pasta, { recursive: true });
const POSES = { ola: "normal", esquerda: "esquerda", direita: "direita", "tanto-faz": "tanto-faz", dormindo: "dormindo", duvida: "duvida" };
for (const [n, humor] of Object.entries(POSES)) fs.writeFileSync(`${pasta}/${n}.svg`, desenharMascote(GIRA, { humor }).replace('aria-hidden="true" focusable="false" ', ""));
fs.writeFileSync(`${pasta}/cabeca.svg`, desenharMascote(GIRA, { recorte: "cabeca" }).replace('aria-hidden="true" focusable="false" ', ""));
