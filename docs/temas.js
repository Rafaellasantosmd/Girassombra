// Cores do site. A pessoa escolhe duas; o resto é calculado para o texto continuar legível.
export const TEMAS = {
  meiodia: { nome: "Meio-dia", ceu: "#ffd12e", sombra: "#0b4da2" },
  mar: { nome: "Mar", ceu: "#7be3da", sombra: "#0a4a78" },
  melancia: { nome: "Melancia", ceu: "#ff9fb4", sombra: "#0d6239" },
  acai: { nome: "Açaí", ceu: "#d8bcff", sombra: "#4d1a80" },
  tarde: { nome: "Fim de tarde", ceu: "#ff9a5c", sombra: "#7a1650" },
  mate: { nome: "Mate com limão", ceu: "#cfe56a", sombra: "#5a3212" },
  asfalto: { nome: "Asfalto", ceu: "#d5dae0", sombra: "#202a36" },
};

const partes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Mistura duas cores #rrggbb. t = 0 dá a primeira, t = 1 dá a segunda. */
export function misturar(a, b, t) {
  const [x, y] = [partes(a), partes(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
function luz(c) {
  const [r, g, b] = partes(c).map((n) => { const v = n / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Contraste da WCAG, de 1 a 21. */
export function contraste(a, b) {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
// Quase preto ou branco; preto puro só quando nenhum dos dois chega a 4,5.
function melhor(fundo, opcoes = ["#12181f", "#ffffff"]) {
  const m = opcoes.reduce((a, b) => (contraste(b, fundo) > contraste(a, fundo) ? b : a));
  return contraste(m, fundo) >= 4.5 ? m : "#000000";
}
/** Escurece ou clareia a cor só o necessário para atingir o contraste contra todos os fundos. */
function ajustar(cor, fundos, alvo) {
  const extremo = melhor(fundos[0], ["#000000", "#ffffff"]);
  for (let t = 0; t <= 1; t += 0.04) {
    const c = misturar(cor, extremo, t);
    if (fundos.every((f) => contraste(c, f) >= alvo)) return c;
  }
  return extremo;
}

// À noite, no modo claro, só o topo da tela de busca escurece. O resto do site não muda.
const DA_NOITE = ["--topo", "--topo-tinta", "--topo-azul", "--topo-sobre-azul", "--cena-longe", "--cena-perto", "--cena-sombra", "--cena-astro", "--cena-chao"];
export function noiteNoClaro(ceu, sombra, maximo) {
  const e = calcularCores(ceu, sombra, true, maximo);
  return Object.fromEntries(DA_NOITE.map((k) => [k.replace("--", "--noite-"), e[k]]));
}

/** Devolve as variáveis CSS de um dos dois modos. */
export function calcularCores(ceuEscolhido, sombraEscolhida, escuro, maximo = false) {
  const fundo = maximo ? (escuro ? "#000000" : "#ffffff") : escuro ? misturar(sombraEscolhida, "#0c1118", 0.82) : "#ffffff";
  const tinta = maximo ? (escuro ? "#ffffff" : "#000000") : escuro ? "#f4f6f8" : "#12181f";
  let mancha = escuro ? 0.35 : 0.1;
  while (contraste(tinta, misturar(fundo, sombraEscolhida, mancha)) < 9) mancha -= 0.01;
  const escolha = maximo ? fundo : misturar(fundo, sombraEscolhida, mancha);
  const azul = ajustar(sombraEscolhida, [fundo, escolha], maximo ? 7 : 4.5);
  // De noite a faixa de cima vira noite também: céu escuro com um resto da cor escolhida.
  const topo = escuro ? misturar(misturar(sombraEscolhida, "#070b16", 0.45), ceuEscolhido, 0.04) : ceuEscolhido;
  const topoTinta = ajustar(melhor(topo), [topo], maximo ? 7 : 4.5);
  const topoAzul = ajustar(escuro ? misturar(sombraEscolhida, "#ffffff", 0.5) : sombraEscolhida, [topo], 3);
  return {
    "--fundo": fundo, "--tinta": tinta, "--escolha": escolha, "--azul": azul, "--sobre-azul": melhor(azul),
    "--suave": maximo ? tinta : ajustar(misturar(tinta, fundo, 0.25), [fundo, escolha], 5),
    "--linha": maximo ? tinta : ajustar(misturar(tinta, fundo, 0.45), [fundo, escolha], 3.2),
    "--erro": ajustar(escuro ? "#ffb0a8" : "#a8130b", [fundo, escolha], maximo ? 7 : 4.5),
    "--topo": topo, "--topo-tinta": topoTinta, "--topo-azul": topoAzul, "--topo-sobre-azul": melhor(topoAzul),
    "--cena-longe": misturar(topo, sombraEscolhida, escuro ? 0.5 : 0.22), "--cena-perto": misturar(topo, sombraEscolhida, escuro ? 0.8 : 0.42),
    "--cena-sombra": escuro ? misturar(sombraEscolhida, "#070b16", 0.15) : sombraEscolhida,
    "--cena-astro": escuro ? "#f3f0dc" : "#ffffff", "--cena-chao": escuro ? "#b9bfca" : "#ffffff",
  };
}

const bloco = (v) => Object.entries(v).map(([k, c]) => `${k}:${c}`).join(";");
/** CSS completo do tema, com os modos claro e escuro. modo: auto, claro ou escuro. */
export function cssDoTema(ceu, sombra, modo, maximo) {
  const [c, e] = [false, true].map((x) => bloco(calcularCores(ceu, sombra, x, maximo)));
  const n = `:root{${bloco(noiteNoClaro(ceu, sombra, maximo))}}`;
  if (modo === "claro") return `${n}:root{color-scheme:light;${c}}`;
  if (modo === "escuro") return `:root{color-scheme:dark;${e}}`;
  return `${n}:root{color-scheme:light;${c}}@media(prefers-color-scheme:dark){:root{color-scheme:dark;${e}}}`;
}
