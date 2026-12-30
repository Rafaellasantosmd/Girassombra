// Telas de ajustes: aparência, leitura, preferências, instalar, guardados e sobre.
import { TEMAS } from "./temas.js";
import { CENARIOS, FAIXAS, desenharCena, desenharLateral } from "./cena.js";
import { posicaoDoSol } from "./calculo.js";
import { $, animar, agoraNoRio, avisar, botao, comDesenho, criar, memoria, telaLarga, toque, vibrar } from "./base.js";
import { MASCOTES } from "./mascotes.js";
import { BLOCOS, CORES, FAMILIAS, OPCOES, PADRAO, aoMudar, aplicar, coresDoTema, desfazer, mascoteAtual, mudar, noEscuro, podeDesfazer, prefs, validar } from "./preferencias.js";
import { acrescentar, aoMudarViagens, apagarTodas, todas, validarViagens } from "./viagens.js";
import { acrescentarLugares, lugares, listaDeLugares, validarLugares } from "./lugares.js";
import { aoEntrar } from "./telas.js";
import { seletorDeCor, notaDaCor } from "./seletor.js";

const PRONTOS = [
  ["Original", {}],
  ["Dia de praia", { tema: "mar", cenario: "praia", onibus: "#ffc91f", faixa: "onda", corFaixa: "#ff5c9e", letreiro: "PRAIA", letra: "gibi", cantos: "redondo" }],
  ["Noite na Lapa", { tema: "tarde", cenario: "lapa", onibus: "#f0383b", faixa: "raio", corFaixa: "#ffc91f", letreiro: "LAPA", letra: "cartaz", cantos: "reto" }],
  ["Jardim", { tema: "melancia", cenario: "mata", onibus: "#ffffff", faixa: "flores", corFaixa: "#ff5c9e", letreiro: "JARDIM", letra: "gibi", cantos: "redondo" }],
  ["Açaí", { tema: "acai", cenario: "simples", onibus: "#a34ee0", faixa: "bolas", corFaixa: "#b5e550", letreiro: "COM GRANOLA", letra: "cartaz", cantos: "redondo" }],
  ["Sem firula", { tema: "asfalto", cenario: "simples", onibus: "#ffffff", faixa: "reta", corFaixa: "#23202e", letreiro: "CENTRO", letra: "placa", cantos: "medio", movimento: false }],
];
// O que um visual pronto ou o "voltar ao original" não mexem: leitura e preferências não são enfeite, e o mascote é escolha à parte.
const manter = () => { const { mascote, tamanho, contraste, modo, comecar, abrir, clima, vibracao, ordem, ocultos } = prefs(); return { mascote, tamanho, contraste, modo, comecar, abrir, clima, vibracao, ordem, ocultos }; };

/* ---------- desenho do topo ---------- */
function ceuDeAgora() {
  const [h, m] = agoraNoRio().slice(11).split(":").map(Number);
  return { altura: posicaoDoSol(new Date(), -22.9, -43.3).altura, dia: Math.min(1, Math.max(0, (h + m / 60 - 5.5) / 13)) };
}
const desenhadas = new WeakMap();
export function desenharCenas() {
  const ceu = ceuDeAgora(), noite = ceu.altura < -1 && !noEscuro();
  document.querySelector(".abertura").toggleAttribute("data-noite", noite);
  for (const c of document.querySelectorAll(".cena")) {
    const [w, h] = [c.clientWidth, c.clientHeight];
    if (!w || !h) continue;
    // No modo claro, as prévias ficam de dia: a pessoa precisa ver a cor de céu que está escolhendo.
    // Só redesenha se algo mudou, para não recomeçar a animação à toa.
    const chave = JSON.stringify([w, h, prefs(), noite, Math.floor(Date.now() / 6e5)]);
    if (desenhadas.get(c) === chave) continue;
    const primeira = !desenhadas.has(c) && c.closest(".abertura");
    desenhadas.set(c, chave);
    c.innerHTML = desenharCena(prefs(), { largura: w, altura: h, livre: c.dataset.livre && telaLarga() ? Number(c.dataset.livre) : 0, ceu: noite && !c.closest(".abertura") ? undefined : ceu, sobra: c.closest(".abertura") ? 20 : 0 });
    if (primeira) animar(c, "chegando"); // só na abertura do site
  }
}

/* ---------- peças ---------- */
const sincronias = [];
// Uma mesma peça pode existir nos Ajustes e em montar.js. O número evita ids e grupos repetidos.
let pecas = 0;
export const sincronizar = () => { for (const f of sincronias) f(prefs()); };
const bolinha = (c, d = c) => `<svg viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="19" fill="${c}"/><path d="M35.4 8.6A19 19 0 0 1 8.6 35.4Z" fill="${d}"/><circle cx="22" cy="22" r="19.5" fill="none" stroke="var(--linha)" stroke-width="2"/></svg>`;

const nomeUnico = (campo) => (document.getElementsByName(`v-${campo}`).length || $(`v-${campo}`) ? `v-${campo}-p${++pecas}` : `v-${campo}`);

/** Grupo de opções. amostra(id) devolve o desenho de cada uma. */
function grupo(campo, legenda, amostra, classe = "", opcoes = OPCOES[campo]) {
  const caixa = criar("div", { class: `amostras ${classe}` }), nome = nomeUnico(campo);
  const itens = Object.entries(opcoes).map(([id, rotulo], i) => {
    const input = criar("input", { type: "radio", name: nome, id: `${nome}-op${i}`, value: id });
    const desenho = amostra ? comDesenho("", "desenho") : null;
    input.addEventListener("change", () => { vibrar(6); mudar({ [campo]: id }); });
    caixa.append(criar("label", { class: "amostra" }, input, ...(desenho ? [desenho] : []), criar("span", { class: "nome" }, rotulo)));
    return { id, input, desenho };
  });
  sincronias.push((v) => { for (const { id, input, desenho } of itens) { input.checked = v[campo] === id; if (desenho) desenho.innerHTML = amostra(id); } });
  return criar("fieldset", { class: "campo" }, criar("legend", {}, legenda), caixa);
}
/** Junta as mudanças seguidas de um mesmo campo em um passo só do desfazer. */
function aoDigitar(input, campo) {
  let mexendo = false;
  input.addEventListener("input", () => { mudar({ [campo]: input.value }, { junta: mexendo }); mexendo = true; });
  input.addEventListener("change", () => { mexendo = false; });
}
const comOutraCor = (campo, legenda) => { const g = grupo(campo, legenda, (c) => bolinha(c), "cores-lista", CORES); g.append(seletorDeCor(campo, "Outra cor", legenda)); return g; };
function chave(campo, rotulo, dica) {
  const input = criar("input", { type: "checkbox", role: "switch", id: `v-${campo}` });
  input.addEventListener("change", () => { mudar({ [campo]: input.checked }); vibrar(); });
  sincronias.push((v) => { input.checked = v[campo]; });
  return criar("label", { class: "chave" }, criar("span", {}, rotulo, ...(dica ? [criar("small", {}, dica)] : [])), input);
}
function campoTexto(campo, rotulo, dica, max) {
  const id = nomeUnico(campo), input = criar("input", { type: "text", id, maxlength: max, autocomplete: "off", "aria-describedby": `${id}-dica` });
  aoDigitar(input, campo);
  sincronias.push((v) => { if (document.activeElement !== input) input.value = v[campo]; });
  return criar("div", { class: "campo" }, criar("label", { for: id }, rotulo), criar("p", { class: "dica", id: `${id}-dica` }, dica), input);
}

/* ---------- escolhas usadas aqui e em montar.js ---------- */
export function pecasDeCores() {
  const nota = criar("p", { class: "dica" });
  const minhas = criar("div", { class: "campo minhas-cores" }, seletorDeCor("corCeu", "Céu e topo"), seletorDeCor("corSombra", "Sombra e botões"), nota);
  sincronias.push((v) => {
    minhas.hidden = v.tema !== "meu";
    nota.textContent = notaDaCor("corSombra", v.corSombra);
  });
  return [grupo("tema", "Cores do site", (id) => bolinha(...(id === "meu" ? [prefs().corCeu, prefs().corSombra] : [TEMAS[id].ceu, TEMAS[id].sombra])), "cores-lista"), minhas];
}
export const pecasDoOnibus = () => [
  campoTexto("letreiro", "Letreiro", "Até 18 letras. Pode ser o destino, um apelido ou o que você quiser.", 18), comOutraCor("onibus", "Pintura"),
  grupo("faixa", "Desenho", (id) => `<svg viewBox="-3 -12 212 126" width="124" height="74">${desenharLateral({ ...prefs(), faixa: id })}</svg>`, "", FAIXAS), comOutraCor("corFaixa", "Cor do desenho"),
];
export const pecasDoCenario = () => [grupo("cenario", "Cenário", (id) => desenharCena({ ...prefs(), cenario: id, mascote: "nenhum" }, { largura: 124, altura: 74, livre: 0 }), "", CENARIOS)];
export function pecasDoMascote() {
  const g = grupo("mascote", "Mascote", null, "mascotes");
  // Os retratos não mudam, então entram uma vez só. O jeito de cada um vai junto para quem usa leitor de tela.
  for (const input of g.querySelectorAll("input")) {
    const m = MASCOTES.find((x) => x.id === input.value);
    if (!m) continue;
    const jeito = criar("span", { id: `${input.id}-jeito`, hidden: true }, `${m.planta}. ${m.personalidade}`);
    input.setAttribute("aria-describedby", jeito.id);
    input.after(criar("img", { src: m.imagens.cabeca, alt: "", width: 72, height: 72, loading: "lazy" }), jeito);
  }
  const quem = criar("p", { class: "quem-e", "aria-hidden": "true" });
  sincronias.push((v) => {
    const m = mascoteAtual(v);
    quem.replaceChildren(...(m ? [criar("b", {}, `${m.nome}, ${m.planta.toLowerCase()}. `), m.personalidade] : ["O site fica sem mascote."]));
  });
  g.querySelector(".mascotes").before(quem);
  return [g];
}

/* ---------- aparência ---------- */
function botaoMini(x) {
  const e = validar(x), [c, s] = coresDoTema(e);
  return `<svg viewBox="0 0 150 84" width="150" height="84"><path d="M0 0H150V84H0Z" fill="${c}"/><path d="M150 0V84H52Z" fill="${s}"/><g transform="translate(12 26) scale(.46)">${desenharLateral(e)}</g>${mascoteAtual() ? `<image href="${mascoteAtual().imagens.cabeca}" x="96" y="24" width="54" height="54"/>` : ""}</svg>`;
}
function montarAparencia() {
  const prontos = criar("div", { class: "prontos" }, ...PRONTOS.map(([nome, x]) => {
    const desenho = comDesenho("", "desenho");
    let com = "";
    sincronias.push((v) => { if (com !== v.mascote) { com = v.mascote; desenho.innerHTML = botaoMini(x); } });
    return botao({}, () => {
      mudar({ ...PADRAO, ...x, ...manter() });
      vibrar();
      avisar(`Visual “${nome}” aplicado. Dá para mudar qualquer parte.`);
    }, desenho, criar("span", {}, nome));
  }));

  const partes = {
    Prontos: [prontos],
    Cores: [...pecasDeCores(), grupo("cantos", "Cantos dos botões", (id) => `<svg viewBox="0 0 44 30" width="44" height="30"><path d="${{ reto: "M2 30V2H44", medio: "M2 30V12Q2 2 12 2H44", redondo: "M2 30V26Q2 2 26 2H44" }[id]}" fill="none" stroke="currentColor" stroke-width="4"/></svg>`)],
    Ônibus: pecasDoOnibus(),
    Topo: [...pecasDoMascote(), ...pecasDoCenario()],
  };
  const nomes = Object.keys(partes), abas = [], paineis = [];
  const escolher = (i, focar) => {
    abas.forEach((a, k) => { a.setAttribute("aria-selected", k === i); a.tabIndex = k === i ? 0 : -1; paineis[k].hidden = k !== i; });
    if (focar) abas[i].focus();
    abas[i].scrollIntoView({ block: "nearest", inline: "center" });
    animar(paineis[i], "surge");
  };
  nomes.forEach((n, i) => {
    abas.push(botao({ role: "tab", id: `parte-${i}`, "aria-controls": `painel-${i}` }, () => { vibrar(6); escolher(i); }, n));
    paineis.push(criar("div", { role: "tabpanel", id: `painel-${i}`, "aria-labelledby": `parte-${i}` }, ...partes[n]));
  });
  const lista = criar("div", { class: "partes", role: "tablist", "aria-label": "O que mudar" }, ...abas);
  lista.addEventListener("keydown", (e) => {
    const i = abas.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); escolher((i + d + abas.length) % abas.length, true); }
  });
  $("partes").append(lista);
  $("painel-aparencia").append(...paineis);
  abas.forEach((a, k) => { a.setAttribute("aria-selected", k === 0); a.tabIndex = k ? -1 : 0; paineis[k].hidden = k > 0; });
}
function sortear() {
  const um = (l) => l[Math.floor(Math.random() * l.length)], ks = (o) => Object.keys(o), onibus = um(ks(CORES));
  mudar({
    tema: um(ks(TEMAS).filter((t) => t !== prefs().tema)), cenario: um(ks(CENARIOS)), onibus, faixa: um(ks(FAIXAS)),
    corFaixa: um(ks(CORES).filter((c) => c !== onibus)), letra: um(["cartaz", "placa", "gibi"]), cantos: um(ks(OPCOES.cantos)),
  });
  vibrar(15);
  avisar("Visual sorteado. Se não gostou, use Desfazer.");
}

/* ---------- ordem do resultado ---------- */
function montarOrdem() {
  const lista = criar("ul", { class: "ordenar" });
  sincronias.push((v) => {
    const ordem = v.ordem.split(","), ocultos = v.ocultos.split(",").filter(Boolean);
    lista.replaceChildren(...ordem.map((b, i) => {
      const caixa = criar("input", { type: "checkbox", id: `v-mostra-${b}` });
      caixa.checked = !ocultos.includes(b);
      caixa.addEventListener("change", () => { mudar({ ocultos: (caixa.checked ? ocultos.filter((x) => x !== b) : [...ocultos, b]).join(",") }); $(`v-mostra-${b}`).focus(); });
      const mover = (d, seta, nome) => botao({ id: `v-${nome}-${b}`, "aria-label": `${nome === "sobe" ? "Subir" : "Descer"} ${BLOCOS[b]}`, disabled: i + d < 0 || i + d >= ordem.length }, () => {
        const nova = [...ordem];
        [nova[i], nova[i + d]] = [nova[i + d], nova[i]];
        mudar({ ordem: nova.join(",") });
        vibrar(6);
        const mesmo = $(`v-${nome}-${b}`);
        (mesmo.disabled ? $(`v-${nome === "sobe" ? "desce" : "sobe"}-${b}`) : mesmo).focus();
        avisar(`${BLOCOS[b]} agora é o ${i + d + 1}º.`);
      }, seta);
      return criar("li", {}, criar("label", {}, caixa, criar("span", {}, BLOCOS[b])), mover(-1, "↑", "sobe"), mover(1, "↓", "desce"));
    }));
  });
  return lista;
}
// Muda a ordem de verdade no HTML, para teclado e leitor de tela seguirem o que se vê.
function arrumarBlocos(v) {
  const ocultos = v.ocultos.split(",");
  const els = v.ordem.split(",").map((b) => { const el = $(`bloco-${b}`); el.toggleAttribute("data-oculto", ocultos.includes(b)); return el; });
  if (els.some((el, i) => $("blocos").children[i] !== el)) $("blocos").append(...els);
}

/* ---------- código para outro aparelho ---------- */
const paraBase64 = (t) => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deBase64 = (t) => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
function criarCodigo() {
  const visual = Object.fromEntries(Object.entries(prefs()).filter(([k, x]) => x !== PADRAO[k]));
  return `GS1.${paraBase64(JSON.stringify({ visual, viagens: todas().map(({ id, ...t }) => t), lugares: lugares() }))}`;
}
function lerCodigo(t) {
  const m = /^GS1\.([\w-]+)$/.exec(t.replace(/\s/g, ""));
  if (!m) return null;
  try { const x = JSON.parse(deBase64(m[1])); return { visual: validar(x.visual), viagens: validarViagens(x.viagens), lugares: validarLugares(x.lugares) }; } catch { return null; }
}
function montarGuardados() {
  const codigo = criar("textarea", { id: "v-codigo", rows: 3, spellcheck: "false", autocomplete: "off", "aria-describedby": "v-codigo-dica" });
  const copiar = botao({ class: "secundario" }, async () => {
    codigo.value = criarCodigo();
    try { await navigator.clipboard.writeText(codigo.value); avisar("Código copiado."); } catch { codigo.select(); avisar("Selecionei o código. Copie por aqui."); }
  }, "Copiar meu código");
  const usar = botao({ class: "secundario" }, () => {
    const lido = lerCodigo(codigo.value);
    if (!lido) { avisar("Esse código não é do Girassombra ou veio cortado. Nada mudou."); return; }
    const n = acrescentar(lido.viagens), l = acrescentarLugares(lido.lugares), novos = [n && `${n} ${n === 1 ? "viagem" : "viagens"}`, l && `${l} ${l === 1 ? "lugar" : "lugares"}`].filter(Boolean);
    mudar(lido.visual);
    avisar(`Ajustes aplicados.${novos.length ? ` Acrescentei ${novos.join(" e ")}.` : ""}`);
  }, "Usar o código colado");
  const original = botao({ class: "secundario" }, () => { mudar({ ...PADRAO }); avisar("Ajustes originais de volta. As viagens continuam.", { rotulo: "Desfazer", fazer: desfazer }); }, "Voltar aos ajustes originais");
  const apagar = botao({ class: "secundario perigo" }, () => { const voltar = apagarTodas(); avisar("Viagens apagadas deste aparelho.", { rotulo: "Desfazer", fazer: voltar }); }, "Apagar todas as viagens");
  const contar = () => { apagar.disabled = !todas().length; };
  aoMudarViagens(contar);
  contar();
  $("painel-guardados").append(
    criar("h2", {}, "Levar para outro aparelho"),
    criar("p", { id: "v-codigo-dica" }, "Não tem cadastro: tudo fica guardado só neste aparelho. O código leva os seus ajustes, viagens e lugares. Quem tiver o código vê tudo isso, então mande só para você."),
    criar("div", { class: "campo" }, criar("label", { for: "v-codigo" }, "Código"), codigo), criar("div", { class: "botoes" }, copiar, usar),
    criar("h2", {}, "Lugares salvos"), listaDeLugares(),
    criar("h2", {}, "Recomeçar"), criar("div", { class: "botoes" }, original, apagar),
  );
}

/* ---------- começo ---------- */
export function prepararAjustes() {
  montarAparencia();
  $("painel-leitura").append(
    grupo("tamanho", "Tamanho do texto", (id) => `<span style="font-size:${{ normal: 1.2, grande: 1.55, enorme: 1.95 }[id]}rem;line-height:1">Aa</span>`, "tres"),
    grupo("letra", "Letra", (id) => `<span style="font:${id === "cartaz" ? 400 : 700} 1.7rem/1 ${FAMILIAS[id].replaceAll('"', "'")},sans-serif">Sente</span>`),
    grupo("modo", "Claro ou escuro", (id) => bolinha(...{ auto: ["#ffffff", "#12181f"], claro: ["#ffffff"], escuro: ["#12181f"] }[id]), "tres"),
    criar("div", { class: "cartao" }, chave("contraste", "Contraste máximo", "Preto no branco, ou branco no preto"), chave("movimento", "Animações", "Desligue para o site ficar parado"),
      ...(toque.existe ? [chave("vibracao", "Vibrar ao tocar")] : [])),
  );
  $("painel-preferencias").append(
    grupo("comecar", "Procurar começa em"), grupo("abrir", "Abrir o site em"),
    criar("div", { class: "cartao campo" }, chave("clima", "Avisar se o céu fechar", "Consulta a previsão da Open-Meteo para o Rio. A sua viagem não é enviada")),
    criar("h2", {}, "Depois da resposta, mostrar"), montarOrdem(), criar("p", { class: "dica" }, "A resposta do lado fica sempre em primeiro."),
  );
  montarGuardados();

  sincronias.push((v) => {
    $("resumo-aparencia").textContent = `${OPCOES.tema[v.tema]}, ${CENARIOS[v.cenario].toLowerCase()}`;
    $("resumo-leitura").textContent = `Texto ${OPCOES.tamanho[v.tamanho].toLowerCase()}, ${v.movimento ? "com" : "sem"} animações`;
    $("resumo-preferencias").textContent = `Começa ${v.comecar === "reta" ? "de onde para onde" : "pela linha"}`;
    $("desfazer").disabled = !podeDesfazer();
    const mascote = mascoteAtual();
    $("flor-duvida").hidden = !mascote;
    if (mascote) $("flor-duvida").src = mascote.imagens.duvida;
  });
  $("desfazer").addEventListener("click", () => { desfazer(); vibrar(6); avisar("Última mudança desfeita."); });
  $("sortear").addEventListener("click", sortear);
  aoMudar(() => { desenharCenas(); arrumarBlocos(prefs()); sincronizar(); });
  for (const rota of ["buscar", "ajustes", "ajustes/aparencia", "montar"]) aoEntrar(rota, desenharCenas);
  new ResizeObserver(desenharCenas).observe(document.body);
  aplicar();
  if (!memoria.funciona) $("sem-memoria").hidden = false;
}
