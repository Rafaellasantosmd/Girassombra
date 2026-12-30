// @ts-check
// Desenha a flor. Função pura: recebe as escolhas e devolve texto SVG, sem tocar na página.

/** @typedef {any} Visual */
/** @typedef {"normal"|"esquerda"|"direita"|"tanto-faz"|"dormindo"|"duvida"} Humor */

const TINTA = "#1d1430";
let serie = 0;

/** @param {string} a @param {string} b @param {number} t */
export function misturar(a, b, t) {
  const n = (/** @type {string} */ c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
const escura = (/** @type {string} */ c, t = 0.25) => misturar(c, "#2a0f45", t);
const clara = (/** @type {string} */ c, t = 0.45) => misturar(c, "#ffffff", t);
const forma = (/** @type {string} */ d, /** @type {string} */ cor, l = 5) => `<path d="${d}" fill="${cor}" stroke="${TINTA}" stroke-width="${l}" stroke-linejoin="round" stroke-linecap="round"/>`;
const traco = (/** @type {string} */ d, /** @type {string} */ cor, l = 5) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${l}" stroke-linejoin="round" stroke-linecap="round"/>`;
const bola = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {string} */ cor, l = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"${l ? ` stroke="${TINTA}" stroke-width="${l}"` : ""}/>`;

/* Pétalas: desenhadas para cima a partir do centro da flor. [caminho, quantidade, giro da fileira de trás, escala da de trás] */
/** @type {Record<string, [string, number, number]>} */
const PETALAS = {
  girassol: ["M-15-38C-20-66-10-80 0-94 10-80 20-66 15-38Z", 12, 1.1],
  margarida: ["M-10-36C-15-70-13-93 0-93 13-93 15-70 10-36Z", 13, 1.03],
  redonda: ["M-20-34C-36-62-26-90 0-90 26-90 36-62 20-34Z", 8, 1.06],
  hibisco: ["M-20-32C-58-62-44-88-24-90-14-96-8-88 0-92 8-88 14-96 24-90 44-88 58-62 20-32Z", 5, 1.04],
  coracao: ["M-12-36C-40-62-34-92-16-92-6-92 0-84 0-80 0-84 6-92 16-92 34-92 40-62 12-36Z", 7, 1.07],
  cravo: ["M-14-36-22-74-14-84-8-78 0-90 8-78 14-84 22-74 14-36Z", 11, 1.09],
  raio: ["M-16-38 0-98 16-38Z", 12, 1.07],
  gota: ["M-7-36C-26-74-18-92 0-92 18-92 26-74 7-36Z", 10, 1.06],
};

function petalas(/** @type {Visual} */ e) {
  const [d, n, s] = PETALAS[e.petala] ?? PETALAS.girassol;
  const fila = (/** @type {number} */ giro, /** @type {number} */ esc, /** @type {string} */ cor, /** @type {boolean} */ nervura) => Array.from({ length: n }, (_, i) =>
    `<g transform="rotate(${((i * 360) / n + giro).toFixed(1)}) scale(${esc})">${forma(d, cor, 4.5)}${nervura ? traco("M0-54V-68", escura(cor, 0.22), 4) : ""}</g>`).join("");
  return `<g transform="translate(120 112)">${fila(180 / n, s, e.corPetala2, false)}${fila(0, 0.93, e.corPetala, true)}</g>`;
}

/* Óculos: lente direita em torno de 0,0. A esquerda é o espelho. */
/** @type {Record<string, string>} */
const LENTES = {
  gatinho: "M-20-9C-8-15 12-14 31-26 31-4 25 17 3 17-14 17-21 6-20-9Z",
  aviador: "M-18-14H15C25-14 26-6 24 2 21 15 12 21 2 21-13 21-22 3-22-7-22-12-21-14-18-14Z",
  redondo: "M22 1A21 21 0 1 1-20 1 21 21 0 1 1 22 1Z",
  quadrado: "M-15-17H19Q26-17 26-10V9Q26 17 18 17H-13Q-20 17-20 9V-10Q-20-17-15-17Z",
  coracao: "M2 21C-14 9-22 0-20-10-18-20-4-21 2-9 8-21 24-20 25-9 26 1 16 10 2 21Z",
  estrela: "M2-25 9-8 27-7 13 5 18 22 2 13-14 22-9 5-23-7-5-8Z",
};

function oculos(/** @type {Visual} */ e, /** @type {string} */ id) {
  if (e.oculos === "nenhum") return "";
  const lente = `url(#${id}l)`;
  const armacao = (/** @type {string} */ d) => traco(d, TINTA, 13) + `<path d="${d}" fill="${lente}" stroke="${e.corArmacao}" stroke-width="6" stroke-linejoin="round"/>`;
  const brilho = (/** @type {number} */ x, /** @type {number} */ y) => `<path d="M${x} ${y}l9-13M${x + 9} ${y + 3}l6-9" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="4" stroke-linecap="round"/>`;
  if (e.oculos === "esportivo") return armacao("M68 92C86 84 154 84 172 92 176 104 168 122 148 122 134 122 128 112 120 112 112 112 106 122 92 122 72 122 64 104 68 92Z") + brilho(80, 110) + brilho(142, 110);
  if (e.oculos === "pixel") return `<path d="M64 90H176V100H168V112H160V120H136V112H128V100H112V112H104V120H80V112H72V100H64Z" fill="${e.corLente}" stroke="${TINTA}" stroke-width="5" stroke-linejoin="round"/><path d="M82 100h8v7h-8zM92 107h8v7h-8zM138 100h8v7h-8zM148 107h8v7h-8z" fill="${misturar(e.corLente, "#ffffff", 0.85)}"/>`;
  const d = LENTES[e.oculos] ?? LENTES.gatinho;
  const ponte = "M112 99Q120 93 128 99";
  return traco(ponte, TINTA, 13) + traco(ponte, e.corArmacao, 6)
    + `<g transform="translate(94 104) scale(-1 1)">${armacao(d)}</g><g transform="translate(146 104)">${armacao(d)}</g>` + brilho(82, 110) + brilho(138, 110);
}

function olhos(/** @type {boolean} */ fechados, /** @type {string} */ cor) {
  if (fechados) return traco("M86 104Q96 114 106 104M134 104Q144 114 154 104", cor, 5);
  return [97, 143].map((x) => `<ellipse cx="${x}" cy="102" rx="11" ry="13" fill="#ffffff" stroke="${TINTA}" stroke-width="4"/>${bola(x + 2, 104, 6.5, TINTA, 0)}${bola(x + 4, 101, 2.4, "#ffffff", 0)}`).join("");
}

function boca(/** @type {string} */ tipo, /** @type {string} */ cor) {
  switch (tipo) {
    case "sorrisao": return forma("M98 130Q120 135 142 130 140 153 120 153 100 153 98 130Z", "#7a1030", 4.5) + `<path d="M102 132Q120 137 138 132L137 138Q120 142 103 138Z" fill="#ffffff"/>`;
    case "sorriso": return traco("M103 133Q120 149 137 133", cor);
    case "lingua": return forma("M112 138H131V145A9.500 9.500 0 0 1 112 145Z", "#ff6f91", 4) + traco("M101 133Q120 145 139 133", cor);
    case "assobio": return forma("M113 139A7 7.500 0 1 0 127 139 7 7.500 0 1 0 113 139Z", "#7a1030", 4.5) + traco("M158 134v-15l11-3v14", cor, 3.500) + bola(154, 135, 4.500, cor, 0) + bola(165, 131, 4.500, cor, 0);
    case "dentinho": return forma("M114 139H126V148H114Z", "#ffffff", 3.500) + traco("M101 134Q120 144 139 134", cor);
    case "seria": return traco("M106 139H134", cor);
    default: return traco("M100 135Q123 149 141 131M137 126 145 133", cor);
  }
}

function bochechas(/** @type {string} */ tipo, /** @type {string} */ cor) {
  if (tipo === "corada") return `<ellipse cx="83" cy="131" rx="8" ry="5" fill="#ff5c7a"/><ellipse cx="157" cy="131" rx="8" ry="5" fill="#ff5c7a"/>`;
  if (tipo === "sardas") return [[80, 129], [87, 134], [90, 127], [150, 127], [153, 134], [160, 129]].map(([x, y]) => bola(x, y, 2.2, cor, 0)).join("");
  if (tipo === "estrelas") return [82, 158].map((x) => `<path transform="translate(${x} 131)" d="M0-9 2.500-3 9-2 4 2 5.500 8 0 5-5.500 8-4 2-9-2-2.500-3Z" fill="#ffffff"/>`).join("");
  return "";
}

function chapeu(/** @type {string} */ tipo, /** @type {string} */ c) {
  switch (tipo) {
    case "palha": return forma("M36 66Q120 28 204 66 200 78 120 74 40 78 36 66Z", "#f3cf7e") + forma("M76 56C76 14 94 4 120 4S164 14 164 56Q120 44 76 56Z", "#f8dc98") + forma("M76 56C76 46 77 41 78 37Q120 26 162 37C163 41 164 46 164 56Q120 44 76 56Z", c, 4) + traco("M92 24Q100 13 114 12", "#ffffff", 4);
    case "bone": return forma("M150 58Q206 50 218 70 196 78 150 71Z", escura(c)) + forma("M72 68C68 24 92 8 118 8S168 26 166 68Q120 52 72 68Z", c) + traco("M118 10Q132 30 131 57M116 10Q98 28 96 60", escura(c), 4) + bola(118, 8, 6, escura(c), 4) + traco("M82 40Q86 26 96 20", "#ffffff", 4);
    case "laco": return forma("M120 38C98 12 74 10 76 30 74 58 98 58 120 38ZM120 38C142 12 166 10 164 30 166 58 142 58 120 38Z", c) + traco("M90 28Q98 32 106 37M150 28Q142 32 134 37", escura(c), 4) + forma("M110 30Q120 25 130 30V46Q120 51 110 46Z", clara(c, 0.2));
    case "fone": return traco("M58 106C54 28 186 28 182 106", TINTA, 17) + traco("M58 106C54 28 186 28 182 106", c, 8) + forma("M46 92Q46 84 56 84H66V132H56Q46 132 46 124ZM194 92Q194 84 184 84H174V132H184Q194 132 194 124Z", c) + traco("M56 94V108M184 94V108", clara(c, 0.6), 4);
    case "coroa": return forma("M80 60 74 14 98 32 120 2 142 32 166 14 160 60Q120 48 80 60Z", c) + traco("M84 49Q120 38 156 49", escura(c), 4) + bola(120, 32, 6, "#f0383b", 3) + bola(97, 40, 4.500, "#6fd3ff", 3) + bola(143, 40, 4.500, "#6fd3ff", 3);
    case "guardasol": return traco("M120 60V6", TINTA, 11) + traco("M120 60V6", "#ffffff", 4) + forma("M32 34C48-22 192-22 208 34 194 24 180 24 168 34 154 22 136 22 120 34 104 22 86 22 72 34 60 24 46 24 32 34Z", c) + `<path d="M120-7C96-6 78 12 73 31 87 21 105 21 120 32 135 21 153 21 167 31 162 12 144-6 120-7Z" fill="#ffffff"/><path d="M120-7C106-2 100 14 99 25 107 25 114 28 120 32 126 28 133 25 141 25 140 14 134-2 120-7Z" fill="${c}"/>` + bola(120, -9, 5, c, 4);
    case "borboleta": return `<g transform="translate(160 40) rotate(16)">${forma("M0 0C-10-28-36-26-32-8-30 4-14 6 0 2-16 6-22 24-8 24 0 24 2 12 0 2 2 12 6 24 14 22 26 18 18 6 0 2 14 4 32 0 32-12 32-28 8-26 0 0Z", c, 4.500)}${bola(-20, -9, 4, "#ffffff", 0)}${bola(20, -11, 4, "#ffffff", 0)}${traco("M0-4V16M0-4Q-4-14-9-17M0-4Q4-14 9-17", TINTA, 4)}</g>`;
    default: return "";
  }
}

/* Na mão: desenhado em torno do ponto em que a folha segura. */
function objeto(/** @type {string} */ tipo) {
  switch (tipo) {
    case "mate": return traco("M4-24 10-44H18", TINTA, 8) + traco("M4-24 10-44H18", "#ff5c9e", 3.500) + forma("M-15-24H15L11 16H-11Z", "#e2882f") + `<path d="M-12-22H12L11-13H-11Z" fill="#fff3d6"/>` + `<circle cx="-13" cy="-23" r="9" fill="#b5e550" stroke="${TINTA}" stroke-width="3.500"/><path d="M-13-31V-15M-21-23H-5" stroke="#ffffff" stroke-width="2"/>`;
    case "coco": return traco("M2-20 10-42", TINTA, 8) + traco("M2-20 10-42", "#f0383b", 3.500) + forma("M-22-8C-22-24-12-28 0-28S22-24 22-8C22 10 12 18 0 18S-22 10-22-8Z", "#3fae4f") + `<ellipse cx="0" cy="-19" rx="13" ry="5.500" fill="#fff8e4" stroke="${TINTA}" stroke-width="3.500"/>` + traco("M-14-6Q-14 4-8 9", "#a6e07f", 4);
    case "picole": return forma("M-3 4H3V20H-3Z", "#e8b27a", 4) + forma("M-14 6V-26C-14-46 14-46 14-26V6Z", "#ff5c9e") + `<path d="M-11-20H11V-8H-11Z" fill="#ffc91f"/><path d="M-11-8H11V3.500H-11Z" fill="#12b5a5"/>` + traco("M-6-24Q-6-33 0-34", "#ffffff", 4);
    case "leque": return forma("M0 12-34-16C-24-46 24-46 34-16Z", "#ff5c9e") + `<path d="M0 8-20-31Q-12-37-6-38ZM0 8 6-38Q14-37 20-31Z" fill="#ffffff"/>` + traco("M0 12-34-16M0 12V-38M0 12 34-16", TINTA, 3.500) + bola(0, 12, 4, "#ffc91f", 3);
    case "celular": return forma("M-13-34H13Q17-34 17-30V12Q17 16 13 16H-13Q-17 16-17 12V-30Q-17-34-13-34Z", "#23202e") + `<path d="M-12-28H12V8H-12Z" fill="#6fd3ff"/><path d="M-12 8V-6L12-20V8Z" fill="#1f6fe0"/>` + bola(-4, -19, 5, "#ffc91f", 0);
    case "pandeiro": return bola(0, -8, 25, "#f0383b") + bola(0, -8, 18, "#fff3d6", 3.500) + [[-21, -20], [21, -20], [-21, 5], [21, 5]].map(([x, y]) => bola(x, y, 5.500, "#ffc91f", 3)).join("");
    default: return "";
  }
}

/* Braços: do caule até a mão. lado -1 é a esquerda de quem olha. */
/** @type {Record<string, [number, number, number, number, number]>} posição da mão x,y; curva x,y; ângulo da folha */
const BRACOS = {
  baixo: [66, 34, 36, -8, 128], alto: [94, -14, 62, 34, 24], cintura: [26, 34, 84, -2, 236], segura: [90, 22, 48, 44, 70], aponta: [102, 6, 50, 26, 84], ombros: [84, 10, 48, 44, 40],
};
/** Caule e braços são uma peça só: primeiro o contorno de todos, depois o verde de todos, sem linha entre eles. */
function planta(/** @type {string[]} */ tipos, /** @type {string} */ cor) {
  const ramos = tipos.map((tipo, i) => {
    const [x, yMao, cx, cy] = BRACOS[tipo], y = yMao - 8, l = i ? 1 : -1;
    // Sai na horizontal, para os dois braços formarem um arco contínuo por cima do caule.
    const p = [[0, 0], [Math.min(26, cx * 0.6), 0], [cx, cy - 4], [x, y]];
    const em = (/** @type {number} */ t) => [0, 1].map((k) => (1 - t) ** 3 * p[0][k] + 3 * (1 - t) ** 2 * t * p[1][k] + 3 * (1 - t) * t * t * p[2][k] + t ** 3 * p[3][k]);
    const [ax, ay] = em(0.2).map((n) => +n.toFixed(1));
    // O segundo traço arredonda o canto entre o braço e o caule.
    return `M0 0C${l * p[1][0]} 0 ${l * cx} ${cy - 4} ${l * x} ${y}M${l * ax} ${ay}Q${l} 2 0 17`;
  }).join("");
  const d = `M0 0V42${ramos}`;
  return `<g transform="translate(120 206)">${traco(d, TINTA, 19)}${traco(d, cor, 10)}</g>`;
}
/** Folha da ponta e o que ela segura. */
function ponta(/** @type {number} */ lado, /** @type {string} */ tipo, /** @type {string} */ cor, /** @type {string} */ item) {
  const [x, yMao, , , ang] = BRACOS[tipo], y = yMao - 8;
  const folha = `<g transform="translate(${x} ${y}) rotate(${ang})">${forma("M0 8C-19 0-19-22 0-38 19-22 19 0 0 8Z", cor, 4.500)}${traco("M0 2V-22", escura(cor), 3.500)}</g>`;
  const coisa = item && item !== "nada" ? `<g transform="translate(${x + 2} ${y - 6}) scale(${lado} 1)">${objeto(item)}</g><g transform="translate(${x} ${y + 3}) rotate(60) scale(.62)">${forma("M0 12C-19 4-19-22 0-34 19-22 19 4 0 12Z", cor, 6)}</g>` : folha;
  return `<g transform="translate(120 206) scale(${lado} 1)">${coisa}</g>`;
}

/** @type {Record<string, string>} */
const VASOS = {
  vaso: "M80 250H160L151 296Q150 302 144 302H96Q90 302 89 296Z",
  caneca: "M82 242H158V292Q158 302 148 302H92Q82 302 82 292Z",
  balde: "M76 242H164L152 302H88Z",
  lata: "M84 244H156V298Q120 306 84 298Z",
  skate: "M84 246H156L149 286H91Z",
};
function vaso(/** @type {Visual} */ e, /** @type {string} */ id) {
  const d = VASOS[e.base] ?? VASOS.vaso, c = e.corBase, k = e.corDesenho;
  const padroes = {
    listras: `<path d="M94 236V306M112 236V306M130 236V306M148 236V306" stroke="${k}" stroke-width="8" fill="none"/>`,
    bolinhas: [[94, 262], [114, 262], [134, 262], [154, 262], [104, 276], [124, 276], [144, 276], [94, 290], [114, 290], [134, 290], [154, 290]].map(([x, y]) => bola(x, y, 4.500, k, 0)).join(""),
    zigue: `<path d="M70 280 85 266 100 280 115 266 130 280 145 266 160 280 175 266" stroke="${k}" stroke-width="8" fill="none"/>`,
    calcadao: [262, 278, 294].map((y) => `<path d="M64 ${y}q14-13 28 0t28 0 28 0 28 0v5q-14 13-28 0t-28 0-28 0-28 0z" fill="${k}"/>`).join(""),
    liso: "",
  };
  let r = "";
  if (e.base === "caneca") r += traco("M158 256H168Q178 256 178 268V274Q178 286 158 286", TINTA, 16) + traco("M158 256H168Q178 256 178 268V274Q178 286 158 286", c, 7);
  if (e.base === "balde") r += traco("M80 246C70 296 170 296 160 246", TINTA, 0.1);
  if (e.base === "skate") r += bola(86, 300, 8, "#ffc91f", 4.500) + bola(154, 300, 8, "#ffc91f", 4.500) + forma("M52 278Q58 288 68 288H172Q182 288 188 278L192 283Q186 296 172 296H68Q54 296 48 283Z", "#12b5a5", 4.500);
  r += `<clipPath id="${id}v"><path d="${d}"/></clipPath><path d="${d}" fill="${c}"/><g clip-path="url(#${id}v)">${padroes[/** @type {keyof typeof padroes} */ (e.desenhoBase)] ?? ""}<path d="M140 230H180V310H134Z" fill="#2a0f45" fill-opacity=".16"/></g>` + traco(d, TINTA);
  if (e.base === "vaso") r += forma("M72 238H168V252H72Z", c) + `<path d="M144 240.500H165.500V249.500H142Z" fill="#2a0f45" fill-opacity=".16"/>`;
  if (e.base === "balde") r += forma("M70 236H170V247H70Z", clara(c, 0.4)) + bola(78, 242, 3, TINTA, 0) + bola(162, 242, 3, TINTA, 0);
  if (e.base === "lata") r += `<ellipse cx="120" cy="244" rx="36" ry="7" fill="#d5dae0" stroke="${TINTA}" stroke-width="5"/><ellipse cx="120" cy="244" rx="24" ry="3" fill="#5a3212"/>`;
  if (e.base === "caneca" || e.base === "skate") r += `<path d="M88 249H152" stroke="#5a3212" stroke-width="6"/>`;
  return r;
}

function amigo(/** @type {string} */ tipo) {
  if (tipo === "caramelo") { const c = "#d98a3d"; return `<g>${traco("M16 290Q-4 276 6 258", TINTA, 15)}${traco("M16 290Q-4 276 6 258", c, 7)}${forma("M14 302C8 272 22 256 38 256S64 274 60 302Z", c)}${forma("M28 302V284M48 302V284", c, 4)}${forma("M24 218 14 204Q10 232 20 238ZM56 218 66 204Q70 232 60 238Z", escura(c, 0.35))}${forma("M20 232C20 212 60 212 60 232 60 252 52 262 40 262S20 252 20 232Z", c)}<ellipse cx="40" cy="249" rx="12" ry="10" fill="#f6d9ac"/>${bola(31, 234, 3.500, TINTA, 0)}${bola(49, 234, 3.500, TINTA, 0)}${forma("M35 243H45L40 248Z", TINTA, 2)}${forma("M37 254H44V260Q40 265 37 260Z", "#ff6f91", 2.500)}</g>`; }
  if (tipo === "gato") { const c = "#4a4458"; return `<g>${traco("M54 294Q76 288 66 266", TINTA, 14)}${traco("M54 294Q76 288 66 266", c, 6)}${forma("M12 302C10 274 22 262 36 262S62 276 58 302Z", c)}${forma("M14 238 12 212 26 222Q36 219 46 222L60 212 58 238C58 254 48 262 36 262S14 254 14 238Z", c)}${traco("M23 240Q27 235 31 240M41 240Q45 235 49 240", "#ffc91f", 4)}<path d="M33 246H39L36 250Z" fill="#ff8fb0"/>${traco("M30 253Q33 256 36 252 39 256 42 253", "#ffffff", 2.500)}<path d="M29 302V288M43 302V288" stroke="${TINTA}" stroke-width="3.500"/></g>`; }
  if (tipo === "pombo") return `<g>${traco("M30 292V302M42 292V302", "#ff7a1a", 5)}${forma("M4 286 24 264C24 254 26 250 30 244 26 226 54 222 54 240 56 252 60 262 56 276 52 294 28 296 4 286Z", "#8d96ab")}${traco("M31 251Q42 258 55 251", "#12b5a5", 6)}${forma("M14 283C24 264 40 264 46 272 42 286 26 288 14 283Z", "#656e84", 4)}${forma("M53 237 66 242 53 246Z", "#ffc91f", 3.500)}${bola(45, 238, 3.500, "#f0383b", 2)}</g>`;
  return "";
}

/**
 * @param {Visual} e escolhas da pessoa
 * @param {{humor?:Humor, recorte?:"inteira"|"cabeca", borda?:boolean, titulo?:string, atributos?:string}} [o]
 * titulo: texto para leitor de tela. Sem ele, o desenho é tratado como enfeite.
 * @returns {string} SVG
 */
export function desenharMascote(e, o = {}) {
  const humor = o.humor ?? "normal", id = `gs${++serie}`, cabecaSo = o.recorte === "cabeca";
  const dorme = humor === "dormindo";
  const tracoRosto = luminosidade(e.corRosto) < 0.2 ? "#ffffff" : TINTA;
  const f = e.corFolha, item = e.mao;
  /** @type {Record<string, [string, string]>} [braço esquerdo, braço direito] */
  const POSES = {
    acenar: ["baixo", item === "nada" ? "alto" : "segura"], cintura: ["cintura", item === "nada" ? "cintura" : "segura"],
    festa: ["alto", item === "nada" ? "alto" : "segura"], relaxada: ["baixo", item === "nada" ? "baixo" : "segura"],
    esquerda: ["aponta", item === "nada" ? "cintura" : "segura"], direita: [item === "nada" ? "cintura" : "segura", "aponta"],
    "tanto-faz": ["ombros", "ombros"], duvida: ["ombros", "cintura"], dormindo: ["baixo", "baixo"],
  };
  const [be, bd] = POSES[humor === "normal" ? e.pose : humor] ?? POSES.acenar;
  // O traço escuro atrás da flor tapa os vãos brancos entre as pétalas e o caule.
  const corpo = cabecaSo ? "" : amigo(e.amigo) + traco("M108 194H132", TINTA, 14);
  const bracos = cabecaSo ? "" : planta([be, bd], f) + vaso(e, id) + ponta(-1, be, f, humor === "direita" ? item : "") + ponta(1, bd, f, bd === "segura" ? item : "");
  const rosto = bola(120, 112, 49, e.corRosto) + `<path d="M150 76A46.500 46.500 0 0 1 104 155.700 54 54 0 0 0 150 76Z" fill="#2a0f45" fill-opacity=".2"/>`;
  const semSol = dorme || e.oculos === "nenhum";
  const cara = bochechas(e.bochecha, tracoRosto) + (semSol ? olhos(dorme, tracoRosto) : "")
    + boca(humor === "duvida" ? "seria" : dorme ? "sorriso" : e.boca, tracoRosto)
    + `<g${dorme ? ' transform="translate(0 -36)"' : humor === "duvida" ? ' transform="rotate(-7 120 104)"' : ""}>${oculos(e, id)}</g>`;
  const cabeca = `<g class="gs-cabeca">${petalas(e)}${rosto}${cara}${chapeu(e.cabeca, e.corCabeca)}${dorme ? traco("M196 40h15l-15 17h15M220 10h11l-11 13h11", TINTA, 12) + traco("M196 40h15l-15 17h15M220 10h11l-11 13h11", "#ffffff", 4.500) : ""}</g>`;
  const tudo = corpo + cabeca + bracos;
  const borda = o.borda ?? e.borda;
  // Contorno de figurinha: a mesma silhueta, branca e mais grossa, por trás.
  const silhueta = tudo.replace(/<clipPath.*?<\/clipPath>/g, "").replace(/<g clip-path[^>]*>.*?<\/g>/g, "").replace(/fill="(?!none)[^"]*"/g, 'fill="#ffffff"').replace(/stroke="[^"]*"/g, 'stroke="#ffffff"').replace(/stroke-width="([\d.]+)"/g, (_, n) => `stroke-width="${+n + 11}"`);
  const contorno = borda ? `<g>${silhueta}</g>` : "";
  const nome = o.titulo ? `role="img" aria-label="${escapar(o.titulo)}"` : 'aria-hidden="true"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cabecaSo ? "8 0 224 224" : "-26 -2 292 318"}" ${nome} focusable="false" ${o.atributos ?? ""}><defs><linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="${e.corLente}"/><stop offset="1" stop-color="${clara(e.corLente, 0.42)}"/></linearGradient></defs>${contorno}${tudo}</svg>`;
}

/** @param {string} t */
export const escapar = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Luminância relativa da WCAG. @param {string} c */
export function luminosidade(c) {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
