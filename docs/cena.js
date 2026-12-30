// Desenho do topo: cenário, ônibus da pessoa e o mascote na sombra. É enfeite, então fica fora do leitor de tela.
import { acharMascote } from "./mascotes.js";
const TINTA = "#1d1430";
export const CENARIOS = { orla: "Orla", lapa: "Lapa", ponto: "Cidade", praia: "Praia", mata: "Mata", simples: "Só cor" };
export const FAIXAS = { onda: "Onda", reta: "Reta", raio: "Raio", bolas: "Bolinhas", flores: "Flores", lisa: "Sem faixa" };

let serie = 0;
const escapar = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const repetir = (de, ate, passo, f) => { let r = ""; for (let x = de; x < ate; x += passo) r += f(x); return r; };
const fino = `stroke="${TINTA}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;

/* Cada cenário recebe o começo da área livre e a largura. O chão começa em 188, numa altura de 230. */
const FUNDOS = {
  orla: (x, l) => `<path d="M${x + l * 0.5 - 165} 190c22-46 44-58 72-58 30 0 44 30 60 58z" fill="var(--cena-longe)"/><path d="M${x + l * 0.5 - 40} 190c4-70 20-126 48-126 30 0 40 60 54 126z" fill="var(--cena-perto)"/><path d="M${x + l * 0.5 - 92} 133 ${x + l * 0.5 + 6} 66" stroke="var(--cena-perto)" stroke-width="2"/><rect x="${x + l * 0.5 - 56}" y="98" width="20" height="13" rx="4" fill="var(--cena-perto)"/><path d="M0 172H${x + l}V190H0Z" fill="var(--cena-perto)"/>`,
  lapa: (x, l) => `<path d="M${x} 96H${x + l}V190H${x}Z" fill="var(--cena-chao)"/>${repetir(x + 8, x + l, 34, (i) => `<path d="M${i} 138V119a12 12 0 0 1 24 0V138ZM${i} 190V162a12 12 0 0 1 24 0V190Z" fill="var(--cena-perto)"/>`)}<path d="M${x} 96H${x + l}M${x} 144H${x + l}" stroke="var(--cena-perto)" stroke-width="4"/><g transform="translate(${x + l * 0.32} 66)"><rect width="66" height="27" rx="4" fill="#ffc91f" ${fino}/><path d="M-5 0H71M10 8v11M24 8v11M38 8v11M52 8v11" fill="none" ${fino}/></g>`,
  ponto: (x, l) => repetir(x, x + l, 74, (i) => { const n = Math.round((i - x) / 74), h = [96, 64, 120, 80][n % 4]; return `<path d="M${i} ${190 - h}h66v${h}h-66z" fill="var(${n % 2 ? "--cena-longe" : "--cena-perto"})"/>${repetir(202 - h, 176, 20, (y) => `<path d="M${i + 10} ${y}h10v9h-10zM${i + 28} ${y}h10v9h-10zM${i + 46} ${y}h10v9h-10z" fill="var(--topo)"/>`)}`; }),
  praia: (x, l) => `<path d="M0 150H${x + l}V190H0Z" fill="var(--cena-perto)"/>${repetir(x, x + l, 60, (i) => `<path d="M${i} 163q8-7 16 0t16 0M${i + 26} 177q8-7 16 0t16 0" fill="none" stroke="var(--cena-chao)" stroke-width="3" stroke-linecap="round"/>`)}<g transform="translate(${x + l * 0.4} 88)"><path d="M0 0 10 104" stroke="${TINTA}" stroke-width="5"/><path d="M-52 16C-40-26 34-34 54 6Q36 0 20 8 2 2-16 11-34 8-52 16Z" fill="#f0383b" ${fino}/><path d="M-6-20C-22-10-20 4-16 11 0 3 8 4 20 8 18-6 8-16-6-20Z" fill="#fff"/></g>`,
  mata: (x, l) => repetir(x - 20, x + l, 62, (i) => `<circle cx="${i + 30}" cy="${150 - ((i * 7) % 26)}" r="46" fill="var(--cena-longe)"/>`) + repetir(x, x + l, 78, (i) => `<path d="M${i + 30} 190C${i + 27} 160 ${i + 30} 140 ${i + 34} 122" fill="none" stroke="var(--cena-perto)" stroke-width="7"/><path d="M${i + 34} 122q-34-22-46 8 24-14 46-8zq-22-36-46-22 28 4 46 22zq12-38 38-30-26 10-38 30zq32-18 44 10-22-14-44-10z" fill="var(--cena-perto)"/>`),
  simples: () => "",
};

const DESENHOS = {
  reta: (c) => `<path d="M0 58H206V70H0Z" fill="${c}"/>`,
  onda: (c) => `<path d="M0 62q13-14 26 0t26 0 26 0 26 0 26 0 26 0 26 0 26 0V92H0Z" fill="${c}"/>`,
  raio: (c) => `<path d="M0 52H76L64 66H110L96 80H206V92H0Z" fill="${c}"/>`,
  bolas: (c) => repetir(8, 206, 20, (x) => `<circle cx="${x}" cy="60" r="5.5" fill="${c}"/><circle cx="${x + 10}" cy="74" r="5.5" fill="${c}"/>`),
  flores: (c) => repetir(14, 206, 34, (x) => `<g transform="translate(${x} 67)" fill="${c}">${[0, 72, 144, 216, 288].map((g) => `<circle r="5.5" cy="-6.5" transform="rotate(${g})"/>`).join("")}<circle r="3.5" fill="#fff"/></g>`),
  lisa: () => "",
};

/** Ônibus de lado, 206 x 112, com a frente para a direita. */
export function desenharLateral({ onibus, faixa, corFaixa, letreiro }) {
  const janela = (x, l) => `<rect x="${x}" y="25" width="${l}" height="25" rx="4" fill="#bfeaff" ${fino}/><path d="M${x + 6} 44l9-13" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
  const roda = (x) => `<circle cx="${x}" cy="96" r="15" fill="${TINTA}"/><circle cx="${x}" cy="96" r="6.5" fill="#fff"/>`;
  const recorte = `gs-lataria-${++serie}`;
  const forma = "M10 4H188Q200 4 202 18L206 60V84Q206 94 196 94H10Q0 94 0 84V14Q0 4 10 4Z";
  return `<clipPath id="${recorte}"><path d="${forma}"/></clipPath><path d="${forma}" fill="${onibus}"/><g clip-path="url(#${recorte})">${(DESENHOS[faixa] ?? DESENHOS.lisa)(corFaixa)}</g>
    <path d="${forma}" fill="none" ${fino} style="stroke-width:5"/>${janela(9, 32)}${janela(47, 32)}${janela(85, 32)}
    <rect x="125" y="25" width="26" height="66" rx="3" fill="#bfeaff" ${fino}/><path d="M138 26V90" ${fino}/><path d="M160 25H196L200 54H160Z" fill="#bfeaff" ${fino}/>
    <rect x="26" y="-7" width="136" height="24" rx="4" fill="${TINTA}"/><text x="94" y="10.5" text-anchor="middle" fill="#ffc91f" font-family="Barlow Semi Condensed,Barlow,sans-serif" font-weight="700" font-size="16"${letreiro.length > 13 ? ' textLength="126" lengthAdjust="spacingAndGlyphs"' : ""}>${escapar(letreiro)}</text>
    <circle cx="199" cy="76" r="5" fill="#fff7c9" ${fino}/>${roda(46)}${roda(166)}`;
}

/**
 * @param {object} v escolhas (ver PADRAO em visual.js)
 * @param {{largura:number, altura:number, livre:number, sobra?:number, ceu?:{dia:number, altura:number}}} t medidas em px; livre é a parte da esquerda ocupada pelo texto, de 0 a 1.
 *   ceu põe o sol onde ele está agora: dia vai de 0 (nascer) a 1 (pôr) e altura em graus, negativa à noite. sobra é quanto do fim da cena fica coberto pela folha de baixo
 */
export function desenharCena(v, { largura, altura: total, livre, ceu, sobra = 0 }) {
  const altura = total - sobra, k = altura / 230, fim = total / k, L = largura / k, x0 = L * livre, l = L - x0;
  const larguraFlor = 182, comMascote = v.mascote !== "nenhum", flor = comMascote ? L - larguraFlor + (l < 380 ? 14 : -l * 0.05) : L;
  const chao = v.cenario === "orla"
    ? `<path d="M0 188H${L}V${fim}H0Z" fill="var(--cena-chao)"/>${[199, 213, 227, 241, 255].map((y) => `<path d="M-10 ${y}${repetir(0, L + 40, 40, () => "q10-10 20 0t20 0")}v5${repetir(0, L + 40, 40, () => "q-10 10-20 0t-20 0")}z" fill="${TINTA}"/>`).join("")}`
    : `<path d="M0 188H${L}V${fim}H0Z" fill="var(--cena-perto)"/>`;
  const noite = ceu && ceu.altura < -1;
  const [ax, ay] = !ceu ? [Math.min(x0 + 54, L - 40), 40] : noite ? [x0 + 70, 46] : [x0 + 40 + ceu.dia * Math.max(0, flor - x0 - 90), 112 - Math.min(1, Math.max(0, ceu.altura) / 60) * 76];
  const astro = noite
    ? `<path class="astro" d="M${ax + 8} ${ay - 25}a25 25 0 1 0 17 32a21 21 0 0 1-17-32z" fill="var(--cena-astro)"/>${[[70, -22], [128, 6], [176, -26], [40, 34]].map(([x, y]) => `<circle class="estrela" cx="${ax + x}" cy="${ay + y}" r="2.6" fill="var(--cena-astro)"/>`).join("")}`
    : `<circle class="astro" cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="25" fill="var(--cena-astro)"/>`;
  return `<svg width="${largura}" height="${total}" viewBox="0 0 ${L.toFixed(1)} ${fim.toFixed(1)}" aria-hidden="true" focusable="false">
    ${astro}${(FUNDOS[v.cenario] ?? FUNDOS.simples)(x0, l)}${chao}
    <path d="M${L} ${livre ? -5 : 20}V${fim}H${L - Math.min(l * 0.62, 330) * (fim + 5) / 235}Z" fill="var(--cena-sombra)" fill-opacity=".94"/>
    <g transform="translate(${livre ? x0 + Math.max(0, (flor - x0 - 210) * 0.45) : flor > 240 ? (flor - 206) * 0.5 : flor - 210} 105)"><g class="onibus-lado">${desenharLateral(v)}</g></g>
    ${comMascote ? `<image href="${acharMascote(v.mascote).imagens.ola}" x="${flor}" y="28" width="${larguraFlor}" height="198"/>` : ""}</svg>`;
}
