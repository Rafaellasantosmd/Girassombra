// Tudo que a pessoa personaliza: cores, topo, ônibus, letra, viagens guardadas e ordem das telas.
// Fala com app.js só por eventos: "girassombra:resultado" (vem de lá) e "girassombra:abrir" (vai para lá).
import { TEMAS, cssDoTema, calcularCores } from "./temas.js";
import { CENARIOS, FAIXAS, desenharCena, desenharLateral } from "./cena.js";
import { ICONES, CORES_VIAGEM, desenharIcone } from "./icones.js";

const $ = (id) => document.getElementById(id);
const CHAVE = "girassombra:visual", CHAVE_CSS = "girassombra:visual:css", CHAVE_VIAGENS = "girassombra:viagens";

/* ---------- opções ---------- */
const CORES = { "#ffffff": "Branco", "#ffc91f": "Amarelo", "#ff7a1a": "Laranja", "#f0383b": "Vermelho", "#ff5c9e": "Rosa", "#a34ee0": "Roxo", "#1f6fe0": "Azul", "#6fd3ff": "Azul claro", "#12b5a5": "Turquesa", "#2f9e44": "Verde", "#b5e550": "Verde-limão", "#23202e": "Preto" };
const LETRAS = { cartaz: "Cartaz", placa: "Placa", gibi: "Gibi", facil: "Fácil de ler" };
const FAMILIAS = { cartaz: '"Lilita One"', placa: '"Barlow Semi Condensed"', gibi: '"Grandstander"', facil: '"Atkinson Hyperlegible"' };
const BLOCOS = { barras: "Sol em cada lado", trechos: "Ao longo da viagem", mapa: "Mapa" };
const OPCOES = {
  tema: { ...Object.fromEntries(Object.entries(TEMAS).map(([k, t]) => [k, t.nome])), meu: "Minhas cores" },
  modo: { auto: "Igual ao aparelho", claro: "Claro", escuro: "Escuro" },
  cenario: CENARIOS, faixa: FAIXAS, letra: LETRAS,
  cantos: { reto: "Retos", medio: "Suaves", redondo: "Bem redondos" },
  tamanho: { normal: "Normal", grande: "Grande", enorme: "Enorme" },
  fala: { carioca: "Carioca", fofa: "Fofo", dramatica: "Dramático", direta: "Direto", muda: "Sem fala" },
  comecar: { linha: "Pela linha", reta: "De onde para onde" },
};
const PADRAO = {
  tema: "meiodia", corCeu: "#ffd12e", corSombra: "#0b4da2", modo: "auto", cenario: "orla", mascote: true,
  titulo: "", onibus: "#ffffff", faixa: "onda", corFaixa: "#1f6fe0", letreiro: "GIRASSOMBRA",
  letra: "cartaz", tamanho: "normal", cantos: "medio", contraste: false, movimento: true,
  fala: "carioca", comecar: "linha", ordem: "barras,trechos,mapa", ocultos: "",
};
const TITULO = "De que lado eu sento?";
const PRONTOS = [
  ["Original", {}],
  ["Dia de praia", { tema: "mar", cenario: "praia", onibus: "#ffc91f", faixa: "onda", corFaixa: "#ff5c9e", letreiro: "PRAIA", letra: "gibi", cantos: "redondo" }],
  ["Noite na Lapa", { tema: "tarde", cenario: "lapa", onibus: "#f0383b", faixa: "raio", corFaixa: "#ffc91f", letreiro: "LAPA", letra: "cartaz", cantos: "reto", fala: "dramatica" }],
  ["Jardim", { tema: "melancia", cenario: "mata", onibus: "#ffffff", faixa: "flores", corFaixa: "#ff5c9e", letreiro: "JARDIM", letra: "gibi", cantos: "redondo", fala: "fofa" }],
  ["Açaí", { tema: "acai", cenario: "simples", onibus: "#a34ee0", faixa: "bolas", corFaixa: "#b5e550", letreiro: "COM GRANOLA", letra: "cartaz", cantos: "redondo" }],
  ["Sem firula", { tema: "asfalto", cenario: "simples", mascote: false, onibus: "#ffffff", faixa: "reta", corFaixa: "#23202e", letreiro: "CENTRO", letra: "placa", cantos: "medio", fala: "muda", movimento: false }],
];
const FALAS = {
  carioca: { esquerdo: "Vai de esquerda e curte a sombra.", direito: "Cola na direita que é sucesso.", "tanto-faz": "Senta onde der e seja feliz.", "sem-sol": "Relaxa, sol aqui não entra." },
  fofa: { esquerdo: "Guardei um lugar na esquerda para você.", direito: "Guardei um lugar na direita para você.", "tanto-faz": "Pode escolher o seu preferido!", "sem-sol": "Boa viagem. Descansa um pouquinho." },
  dramatica: { esquerdo: "Esquerda! Salve-se enquanto há tempo!", direito: "Direita! Não olhe para trás!", "tanto-faz": "Não há escapatória. Nem perigo.", "sem-sol": "Enfim, a escuridão me acolhe." },
  direta: { esquerdo: "Esquerda.", direito: "Direita.", "tanto-faz": "Qualquer lado.", "sem-sol": "Sem sol." },
};
const POSES = { esquerdo: "esquerda", direito: "direita", "tanto-faz": "tanto-faz", "sem-sol": "dormindo" };

/* ---------- estado ---------- */
const ehCor = (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
const texto = (t, max) => String(t).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
const ordemValida = (t) => { const k = Object.keys(BLOCOS), v = String(t).split(",").filter((x, i, a) => k.includes(x) && a.indexOf(x) === i); return [...v, ...k.filter((x) => !v.includes(x))].join(","); };

/** Aceita qualquer coisa, inclusive dado antigo ou colado por outra pessoa, e devolve escolhas válidas. */
function validar(x) {
  const v = { ...PADRAO };
  if (!x || typeof x !== "object") return v;
  for (const [k, padrao] of Object.entries(PADRAO)) {
    const n = x[k];
    if (n === undefined) continue;
    if (typeof padrao === "boolean") v[k] = n === true;
    else if (k.startsWith("cor") || k === "onibus") { if (ehCor(n)) v[k] = n.toLowerCase(); }
    else if (OPCOES[k]) { if (typeof n === "string" && Object.hasOwn(OPCOES[k], n)) v[k] = n; }
    else if (k === "titulo") v[k] = texto(n, 60);
    else if (k === "letreiro") v[k] = texto(n, 18);
    else if (k === "ordem") v[k] = ordemValida(n);
    else if (k === "ocultos") v[k] = String(n).split(",").filter((b) => Object.hasOwn(BLOCOS, b)).join(",");
  }
  return v;
}
function validarViagens(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.filter((t) => t && typeof t === "object" && t.viagem && typeof t.viagem === "object").slice(0, 30).map((t, i) => ({
    id: `v${Date.now().toString(36)}${i}`, nome: texto(t.nome ?? "", 40) || "Viagem", resumo: texto(t.resumo ?? "", 160),
    icone: Object.hasOwn(ICONES, t.icone) ? t.icone : "estrela", cor: Object.hasOwn(CORES_VIAGEM, t.cor) ? t.cor : "azul", viagem: t.viagem,
  }));
}
const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let salva = true;
const gravar = (k, v) => { try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); salva = true; } catch { salva = false; } };

let v = validar(ler(CHAVE));
let viagens = validarViagens(ler(CHAVE_VIAGENS));
let passado = [];
let ultima = null; // último resultado mostrado

function mudar(novo, { junta = false } = {}) {
  if (!junta) passado = [...passado.slice(-49), v];
  v = validar({ ...v, ...novo });
  gravar(CHAVE, v);
  aplicar();
  sincronizar();
}
function desfazer() {
  if (!passado.length) return;
  v = passado.pop();
  gravar(CHAVE, v);
  aplicar();
  sincronizar();
  avisar("Última mudança desfeita.");
}
const avisar = (t) => { $("aviso-visual").textContent = ""; requestAnimationFrame(() => { $("aviso-visual").textContent = salva ? t : `${t} Este navegador não deixa guardar, então vale só até fechar.`; }); };

/* ---------- aplicar no site ---------- */
const cores = () => (v.tema === "meu" ? [v.corCeu, v.corSombra] : [TEMAS[v.tema].ceu, TEMAS[v.tema].sombra]);
let folha = $("tema-salvo");
function aplicar() {
  const raiz = document.documentElement;
  const [ceu, sombra] = cores();
  const corpo = v.letra === "facil" ? '"Atkinson Hyperlegible"' : "Barlow";
  const css = cssDoTema(ceu, sombra, v.modo, v.contraste)
    + `:root{--titulo:${FAMILIAS[v.letra]},"Barlow Semi Condensed",system-ui,sans-serif;--peso-titulo:${v.letra === "cartaz" ? 400 : 700};--texto:${corpo},system-ui,sans-serif;--canto:${{ reto: "0", medio: ".6rem", redondo: "1.6rem" }[v.cantos]};font-size:${{ normal: 100, grande: 118, enorme: 137 }[v.tamanho]}%}`;
  if (!folha) { folha = document.createElement("style"); folha.id = "tema-salvo"; document.head.append(folha); }
  folha.textContent = css;
  gravar(CHAVE_CSS, css);
  raiz.toggleAttribute("data-parado", !v.movimento);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(raiz).getPropertyValue("--topo").trim() || ceu);
  $("titulo-busca").textContent = v.titulo || TITULO;
  desenharCenas();
  arrumarBlocos();
  mostrarFala();
}
function desenharCenas() {
  for (const c of document.querySelectorAll(".cena")) {
    const [w, h] = [c.clientWidth, c.clientHeight];
    if (w && h) c.innerHTML = desenharCena(v, { largura: w, altura: h, livre: c.dataset.livre && w > 672 ? Number(c.dataset.livre) : 0 });
  }
}
// Muda a ordem de verdade no HTML, para teclado e leitor de tela seguirem o que se vê.
function arrumarBlocos() {
  const ocultos = v.ocultos.split(",");
  let depois = null;
  const caixa = $("blocos");
  for (const b of v.ordem.split(",")) {
    const el = $(`bloco-${b}`);
    const voltou = el.hasAttribute("data-oculto") && !ocultos.includes(b);
    el.toggleAttribute("data-oculto", ocultos.includes(b));
    if (b === "mapa" && voltou && ultima && !$("mapa").childElementCount) $("erro-mapa").textContent = "O mapa aparece na próxima consulta.";
    const alvo = depois ? depois.nextElementSibling : caixa.firstElementChild;
    if (alvo !== el) caixa.insertBefore(el, alvo);
    depois = el;
  }
}
function mostrarFala() {
  if (!ultima) return;
  const frase = FALAS[v.fala]?.[ultima.lado];
  $("fala").hidden = !v.mascote;
  $("fala-flor").src = `mascote/${POSES[ultima.lado]}.svg`;
  $("fala-texto").hidden = !frase;
  $("fala-texto").textContent = frase ?? "";
}

/* ---------- criação de elementos ---------- */
function criar(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, x] of Object.entries(atributos)) if (x !== false && x !== undefined) el.setAttribute(k, x === true ? "" : x);
  el.append(...filhos);
  return el;
}
const comDesenho = (svg, classe) => { const s = criar("span", { class: classe, "aria-hidden": "true" }); s.innerHTML = svg; return s; };
const sincronias = [];
function sincronizar() { for (const f of sincronias) f(); $("desfazer").disabled = !passado.length; }

/** Grupo de opções. amostra(id) devolve o desenho de cada uma. */
function grupo(campo, legenda, opcoes, amostra, classe = "") {
  const caixa = criar("div", { class: `amostras ${classe}` });
  const itens = Object.entries(opcoes).map(([id, nome], i) => {
    const input = criar("input", { type: "radio", name: `v-${campo}`, id: `v-${campo}-${i}`, value: id });
    const desenho = amostra ? comDesenho("", "desenho") : null;
    input.addEventListener("change", () => mudar({ [campo]: id }));
    caixa.append(criar("label", { class: "amostra" }, input, ...(desenho ? [desenho] : []), criar("span", { class: "nome" }, nome)));
    return { id, input, desenho };
  });
  sincronias.push(() => { for (const { id, input, desenho } of itens) { input.checked = v[campo] === id; if (desenho) desenho.innerHTML = amostra(id); } });
  return criar("fieldset", { class: "campo" }, criar("legend", {}, legenda), caixa);
}
const bolinha = (c, d = c) => `<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="19" fill="${c}"/><path d="M35.4 8.6A19 19 0 0 1 8.6 35.4Z" fill="${d}"/><circle cx="22" cy="22" r="19.5" fill="none" stroke="var(--linha)" stroke-width="2"/></svg>`;

function seletorDeCor(campo, rotulo) {
  const input = criar("input", { type: "color", id: `v-${campo}` });
  let mexendo = false;
  input.addEventListener("input", () => { mudar({ [campo]: input.value }, { junta: mexendo }); mexendo = true; });
  input.addEventListener("change", () => { mexendo = false; });
  sincronias.push(() => { input.value = v[campo]; });
  return criar("label", { class: "cor-livre" }, input, criar("span", {}, rotulo));
}
const comOutraCor = (campo, legenda) => { const g = grupo(campo, legenda, CORES, (c) => bolinha(c), "cores-lista"); g.append(seletorDeCor(campo, "Outra cor")); return g; };

function chave(rotulo, lerValor, mudarValor, id) {
  const input = criar("input", { type: "checkbox", id });
  input.addEventListener("change", () => mudarValor(input.checked));
  sincronias.push(() => { input.checked = lerValor(); });
  return criar("label", { class: "opcao" }, input, criar("span", {}, rotulo));
}
const chaveSimples = (campo, rotulo) => chave(rotulo, () => v[campo], (x) => mudar({ [campo]: x }), `v-${campo}`);

function campoTexto(campo, rotulo, dica, max) {
  const input = criar("input", { type: "text", id: `v-${campo}`, maxlength: max, autocomplete: "off", "aria-describedby": `v-${campo}-dica` });
  let mexendo = false;
  input.addEventListener("input", () => { mudar({ [campo]: input.value }, { junta: mexendo }); mexendo = true; });
  input.addEventListener("change", () => { mexendo = false; });
  sincronias.push(() => { if (document.activeElement !== input) input.value = v[campo]; });
  return criar("div", { class: "campo" }, criar("label", { for: `v-${campo}` }, rotulo), criar("p", { class: "dica", id: `v-${campo}-dica` }, dica), input);
}
const secao = (titulo, aberta, ...filhos) => criar("details", { open: aberta }, criar("summary", {}, titulo), criar("div", { class: "dentro" }, ...filhos));

function botaoMini(x) {
  const e = validar(x), [c, s] = e.tema === "meu" ? [e.corCeu, e.corSombra] : [TEMAS[e.tema].ceu, TEMAS[e.tema].sombra];
  return `<svg viewBox="0 0 150 84" width="150" height="84"><path d="M0 0H150V84H0Z" fill="${c}"/><path d="M150 0V84H52Z" fill="${s}"/><g transform="translate(12 26) scale(.46)">${desenharLateral(e)}</g>${e.mascote ? '<image href="mascote/cabeca.svg" x="96" y="24" width="54" height="54"/>' : ""}</svg>`;
}

/* ---------- painel ---------- */
function montarPainel() {
  const prontos = criar("div", { class: "prontos" }, ...PRONTOS.map(([nome, x]) => {
    const b = criar("button", { type: "button" }, comDesenho(botaoMini(x), "desenho"), criar("span", {}, nome));
    // Um pronto muda o visual, mas respeita leitura, frase própria e ordem das telas.
    b.addEventListener("click", () => {
      const { tamanho, contraste, modo, titulo, comecar, ordem, ocultos } = v;
      mudar({ ...PADRAO, ...x, tamanho, contraste, modo, titulo, comecar, ordem, ocultos });
      avisar(`Visual “${nome}” aplicado. Agora dá para mudar qualquer parte.`);
    });
    return b;
  }));

  const minhas = criar("div", { class: "campo minhas-cores" }, seletorDeCor("corCeu", "Céu e topo"), seletorDeCor("corSombra", "Sombra e botões"), criar("p", { class: "dica", id: "nota-cor" }));
  sincronias.push(() => {
    minhas.hidden = v.tema !== "meu";
    const real = calcularCores(v.corCeu, v.corSombra, false, v.contraste)["--azul"];
    $("nota-cor").textContent = real === v.corSombra ? "Essas cores têm contraste para ler." : "A segunda cor ficou mais escura nos botões e textos, para dar para ler.";
  });

  const lista = criar("ul", { class: "ordenar" });
  function desenharOrdem(focar) {
    const ordem = v.ordem.split(","), ocultos = v.ocultos.split(",").filter(Boolean);
    lista.replaceChildren(...ordem.map((b, i) => {
      const caixa = criar("input", { type: "checkbox", id: `v-mostra-${b}` });
      caixa.checked = !ocultos.includes(b);
      caixa.addEventListener("change", () => { mudar({ ocultos: (caixa.checked ? ocultos.filter((x) => x !== b) : [...ocultos, b]).join(",") }); $(`v-mostra-${b}`).focus(); });
      const mover = (d, seta, nome) => {
        const botao = criar("button", { type: "button", id: `v-${nome}-${b}`, "aria-label": `${nome === "sobe" ? "Subir" : "Descer"} ${BLOCOS[b]}`, disabled: i + d < 0 || i + d >= ordem.length }, seta);
        botao.addEventListener("click", () => {
          const nova = [...ordem];
          [nova[i], nova[i + d]] = [nova[i + d], nova[i]];
          mudar({ ordem: nova.join(",") });
          const mesmo = $(`v-${nome}-${b}`);
          (mesmo.disabled ? $(`v-${nome === "sobe" ? "desce" : "sobe"}-${b}`) : mesmo).focus();
          avisar(`${BLOCOS[b]} agora é o ${i + d + 1}º.`);
        });
        return botao;
      };
      return criar("li", {}, criar("label", {}, caixa, criar("span", {}, BLOCOS[b])), mover(-1, "↑", "sobe"), mover(1, "↓", "desce"));
    }));
  }
  sincronias.push(desenharOrdem);

  const codigo = criar("textarea", { id: "v-codigo", rows: 3, spellcheck: "false", autocomplete: "off", "aria-describedby": "v-codigo-dica" });
  const copiar = criar("button", { type: "button", class: "secundario" }, "Copiar meu código");
  copiar.addEventListener("click", async () => {
    codigo.value = criarCodigo();
    try { await navigator.clipboard.writeText(codigo.value); avisar("Código copiado."); } catch { codigo.select(); avisar("Selecionei o código. Copie por aqui."); }
  });
  const usar = criar("button", { type: "button", class: "secundario" }, "Usar o código colado");
  usar.addEventListener("click", () => {
    const lido = lerCodigo(codigo.value);
    if (!lido) { avisar("Esse código não é do Girassombra ou veio cortado. Nada mudou."); return; }
    const novas = lido.viagens.filter((t) => !viagens.some((x) => JSON.stringify(x.viagem) === JSON.stringify(t.viagem)));
    viagens = [...viagens, ...novas];
    gravar(CHAVE_VIAGENS, viagens);
    mudar(lido.visual);
    listarViagens();
    avisar(`Visual aplicado${novas.length ? ` e ${novas.length} ${novas.length === 1 ? "viagem acrescentada" : "viagens acrescentadas"}` : ""}.`);
  });
  const zerar = criar("button", { type: "button", class: "secundario" }, "Voltar ao visual original");
  zerar.addEventListener("click", () => { mudar(PADRAO); avisar("Visual original de volta. As viagens guardadas continuam. Para voltar atrás, use Desfazer."); });

  $("painel").append(
    criar("h2", {}, "Comece por um pronto"), prontos,
    secao("Cores", true, grupo("tema", "Cores do site", OPCOES.tema, (id) => (id === "meu" ? bolinha(v.corCeu, v.corSombra) : bolinha(TEMAS[id].ceu, TEMAS[id].sombra)), "cores-lista"), minhas, grupo("modo", "Claro ou escuro", OPCOES.modo)),
    secao("Meu ônibus", false, campoTexto("letreiro", "Letreiro", "Até 18 letras. Pode ser o destino, um apelido ou o que você quiser.", 18), comOutraCor("onibus", "Pintura"), grupo("faixa", "Desenho", FAIXAS, (id) => `<svg viewBox="-3 -12 212 126" width="124" height="74">${desenharLateral({ ...v, faixa: id })}</svg>`), comOutraCor("corFaixa", "Cor do desenho")),
    secao("Topo do site", false, campoTexto("titulo", "Frase da abertura", `Vazio volta para “${TITULO}”`, 60), grupo("cenario", "Cenário", CENARIOS, (id) => desenharCena({ ...v, cenario: id, mascote: false }, { largura: 124, altura: 74, livre: 0 })), chaveSimples("mascote", "Mostrar o mascote"), grupo("fala", "Jeito de o mascote falar", OPCOES.fala)),
    secao("Letra e leitura", false, grupo("letra", "Letra", LETRAS, (id) => `<span style="font:${id === "cartaz" ? 400 : 700} 2rem/1 ${FAMILIAS[id].replaceAll('"', "'")},sans-serif">Sente</span>`), grupo("tamanho", "Tamanho do texto", OPCOES.tamanho), grupo("cantos", "Cantos dos botões", OPCOES.cantos), chaveSimples("contraste", "Contraste máximo"), chaveSimples("movimento", "Animações")),
    secao("Ordem das telas", false, grupo("comecar", "Procurar começa em", OPCOES.comecar), criar("p", { class: "legenda", id: "legenda-ordem" }, "Depois da resposta, mostrar"), lista, criar("p", { class: "dica" }, "A resposta do lado fica sempre em primeiro.")),
    secao("Levar para outro aparelho", false, criar("p", { id: "v-codigo-dica" }, "Não tem cadastro: tudo fica guardado só neste aparelho. O código leva o seu visual e as suas viagens. Quem tiver o código vê os lugares das viagens, então mande só para você."), criar("div", { class: "campo" }, criar("label", { for: "v-codigo" }, "Código"), codigo), criar("div", { class: "botoes" }, copiar, usar), zerar),
  );
}

/* ---------- código para outro aparelho ---------- */
const paraBase64 = (t) => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deBase64 = (t) => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
function criarCodigo() {
  const visual = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== PADRAO[k]));
  return `GS1.${paraBase64(JSON.stringify({ visual, viagens: viagens.map(({ id, ...t }) => t) }))}`;
}
function lerCodigo(t) {
  const m = /^GS1\.([\w-]+)$/.exec(t.replace(/\s/g, ""));
  if (!m) return null;
  try { const x = JSON.parse(deBase64(m[1])); return { visual: validar(x.visual), viagens: validarViagens(x.viagens) }; } catch { return null; }
}

function surpresa() {
  const um = (l) => l[Math.floor(Math.random() * l.length)], ks = (o) => Object.keys(o);
  const onibus = um(ks(CORES));
  mudar({
    tema: um(ks(TEMAS).filter((t) => t !== v.tema)), cenario: um(ks(CENARIOS)), onibus, faixa: um(ks(FAIXAS)),
    corFaixa: um(ks(CORES).filter((c) => c !== onibus)), letra: um(["cartaz", "placa", "gibi"]), cantos: um(ks(OPCOES.cantos)),
  });
  avisar("Visual sorteado. Se não gostou, use Desfazer.");
}

/* ---------- viagens guardadas ---------- */
function listarViagens() {
  $("minhas-viagens").hidden = !viagens.length;
  $("lista-viagens").replaceChildren(...viagens.map((t) => {
    const abrir = criar("button", { type: "button", class: "ir" }, comDesenho(desenharIcone(t.icone), "ladrilho"), criar("span", {}, criar("b", {}, t.nome), criar("small", {}, t.resumo)));
    abrir.firstChild.style.background = CORES_VIAGEM[t.cor][1];
    abrir.firstChild.style.color = ["amarelo", "laranja", "rosa"].includes(t.cor) ? "#12181f" : "#ffffff";
    abrir.addEventListener("click", () => document.dispatchEvent(new CustomEvent("girassombra:abrir", { detail: t.viagem })));
    const editar = criar("button", { type: "button", class: "editar", id: `editar-${t.id}`, "aria-label": `Editar ${t.nome}` }, "Editar");
    editar.addEventListener("click", () => abrirFicha(t));
    return criar("li", {}, abrir, editar);
  }));
}
let emEdicao = null, apagada = null;
function abrirFicha(t) {
  emEdicao = t;
  const nova = !viagens.includes(t);
  $("ficha-titulo").textContent = nova ? "Guardar esta viagem" : "Editar viagem";
  $("ficha-nome").value = t.nome;
  $("ficha-resumo").textContent = t.resumo;
  for (const [nome, valor] of [["icone", t.icone], ["cor", t.cor]]) document.querySelector(`input[name="ficha-${nome}"][value="${valor}"]`).checked = true;
  $("ficha-apagar").hidden = $("ficha-subir").hidden = nova;
  $("ficha-subir").disabled = viagens.indexOf(t) < 1;
  $("ficha").showModal();
}
function montarFicha() {
  const op = (nome, id, rotulo, desenho) => { const d = comDesenho(desenho, "desenho"); return criar("label", { class: "amostra" }, criar("input", { type: "radio", name: `ficha-${nome}`, id: `ficha-${nome}-${id}`, value: id }), d, criar("span", { class: "nome" }, rotulo)); };
  $("ficha-icones").append(...Object.entries(ICONES).map(([id, [n]]) => op("icone", id, n, desenharIcone(id))));
  $("ficha-cores").append(...Object.entries(CORES_VIAGEM).map(([id, [n, c]]) => op("cor", id, n, bolinha(c))));
  $("ficha-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const dados = { nome: texto($("ficha-nome").value, 40) || "Viagem", icone: document.querySelector('input[name="ficha-icone"]:checked').value, cor: document.querySelector('input[name="ficha-cor"]:checked').value };
    const nova = !viagens.includes(emEdicao);
    if (nova) viagens = [{ ...emEdicao, ...dados }, ...viagens].slice(0, 30);
    else Object.assign(emEdicao, dados);
    fecharFicha(nova ? `“${dados.nome}” guardada. Ela aparece no começo do site.` : "Viagem atualizada.");
  });
  $("ficha-subir").addEventListener("click", () => { const i = viagens.indexOf(emEdicao); [viagens[i - 1], viagens[i]] = [viagens[i], viagens[i - 1]]; fecharFicha(`${emEdicao.nome} subiu.`); });
  $("ficha-apagar").addEventListener("click", () => { apagada = [emEdicao, viagens.indexOf(emEdicao)]; viagens = viagens.filter((t) => t !== emEdicao); fecharFicha(`${emEdicao.nome} foi apagada.`); $("voltar-viagem").hidden = false; $("voltar-viagem").focus(); });
  $("voltar-viagem").addEventListener("click", () => { viagens.splice(apagada[1], 0, apagada[0]); const id = apagada[0].id; apagada = null; $("voltar-viagem").hidden = true; gravar(CHAVE_VIAGENS, viagens); listarViagens(); $(`editar-${id}`).focus(); avisar("Viagem de volta."); });
  $("ficha-cancelar").addEventListener("click", () => $("ficha").close());
}
function fecharFicha(aviso) {
  $("ficha").close();
  $("voltar-viagem").hidden = true;
  gravar(CHAVE_VIAGENS, viagens);
  listarViagens();
  mostrarGuardar();
  avisar(aviso);
}
function mostrarGuardar() {
  if (!ultima) return;
  const ja = viagens.some((t) => JSON.stringify(t.viagem) === JSON.stringify(ultima.viagem));
  const comLocal = ultima.viagem.modo === "reta" && !(ultima.viagem.origem && ultima.viagem.destino);
  $("guardar-viagem").hidden = ja || comLocal;
  $("guardada").textContent = ja ? "Esta viagem está guardada no começo do site." : comLocal ? "Para guardar, escolha um bairro ou ponto no lugar da sua localização." : "";
}

/* ---------- telas ---------- */
let voltarPara = null;
function abrirVisual() {
  voltarPara = [$("tela-busca"), $("tela-resultado")].find((t) => !t.hidden);
  voltarPara.hidden = true;
  $("tela-visual").hidden = false;
  document.body.dataset.tela = "visual";
  desenharCenas();
  scrollTo(0, 0);
  $("titulo-visual").focus({ preventScroll: true });
}
function fecharVisual() {
  $("tela-visual").hidden = true;
  voltarPara.hidden = false;
  delete document.body.dataset.tela;
  desenharCenas();
  scrollTo(0, 0);
  $("abrir-visual").focus({ preventScroll: true });
}

document.addEventListener("girassombra:resultado", ({ detail }) => { ultima = detail; mostrarFala(); mostrarGuardar(); });
$("abrir-visual").addEventListener("click", () => ($("tela-visual").hidden ? abrirVisual() : fecharVisual()));
$("fechar-visual").addEventListener("click", fecharVisual);
$("desfazer").addEventListener("click", desfazer);
$("surpresa").addEventListener("click", surpresa);
$("guardar-viagem").addEventListener("click", () => abrirFicha({ id: `v${Date.now().toString(36)}`, nome: "", resumo: ultima.texto, icone: "estrela", cor: "azul", viagem: ultima.viagem }));
new ResizeObserver(desenharCenas).observe(document.body);
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", aplicar);

montarPainel();
montarFicha();
aplicar();
sincronizar();
listarViagens();
// Só vale para quem ainda não tem viagem lembrada: ela já traz o jeito de procurar.
if (v.comecar === "reta" && !ler("girassombra:viagem")) $("modo-reta").checked = true;
