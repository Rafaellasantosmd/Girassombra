// Seletor de cores: folha com área de cor, régua de matiz, código hex, sugestões e cores usadas há pouco.
// Enquanto o dedo arrasta, só a folha muda, uma vez por quadro. O site e a memória mudam uma vez, ao fechar.
import { TEMAS, calcularCores, contraste, misturar } from "./temas.js";
import { hexParaHsv, hsvParaHex, lerHex, nomeDaCor } from "./cores.js";
import { desenharLateral } from "./cena.js";
import { abrirFolha, animar, avisar, botao, comDesenho, criar, memoria, prepararFolha, vibrar } from "./base.js";
import { aoMudar, coresDoTema, desfazer, mudar, prefs } from "./preferencias.js";

const CHAVE = "girassombra:cores-usadas", MAXIMO = 8;
const EXTRAS = { "#f4a6c0": "Rosa claro", "#c9b6f2": "Lavanda", "#a8e6cf": "Menta", "#fff1cf": "Creme", "#c8553d": "Terracota", "#7a1f3d": "Vinho" };
const doSite = (campo) => campo === "corCeu" || campo === "corSombra";
const noEscuro = () => prefs().modo === "escuro" || (prefs().modo === "auto" && matchMedia("(prefers-color-scheme:dark)").matches);
const usadas = () => { const l = memoria.ler(CHAVE); return Array.isArray(l) ? l.filter((c) => typeof c === "string" && lerHex(c) === c).slice(0, MAXIMO) : []; };
const numero = (n) => n.toFixed(1).replace(".", ",");

function coresCom(campo, cor) {
  const v = { ...prefs(), [campo]: cor };
  return calcularCores(v.corCeu, v.corSombra, noEscuro(), v.contraste);
}
/** Diz o que o site faz com a cor para o texto continuar legível. Vazio se não há nada a dizer. */
export function notaDaCor(campo, cor, c = doSite(campo) ? coresCom(campo, cor) : null) {
  if (campo === "corSombra") {
    if (c["--azul"] === cor) return `Dá para ler bem. Contraste de ${numero(contraste(cor, c["--fundo"]))} com o fundo.`;
    return `Para dar para ler, botões e textos usam um tom mais ${contraste(c["--azul"], "#000000") < contraste(cor, "#000000") ? "escuro" : "claro"}: ${c["--azul"].toUpperCase()}. A sombra do desenho ${noEscuro() ? "também se ajusta ao modo escuro" : "fica com a sua cor"}.`;
  }
  if (campo === "corCeu") {
    if (noEscuro()) return "No modo escuro o topo vira noite e aproveita só um pouco desta cor.";
    return `O texto do topo se ajusta sozinho. Contraste de ${numero(contraste(c["--topo-tinta"], c["--topo"]))}.`;
  }
  const v = { ...prefs(), [campo]: cor };
  if (campo === "corFaixa" && v.faixa === "lisa") return "O ônibus está sem faixa. Escolha um desenho para esta cor aparecer.";
  const [a, b] = [v.onibus, v.corFaixa].map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)));
  if (v.faixa !== "lisa" && Math.hypot(...a.map((x, i) => x - b[i])) < 40) return "Pintura e desenho estão quase da mesma cor, então o desenho some.";
  return "";
}

function sugestoes(campo) {
  if (doSite(campo)) return Object.values(TEMAS).map((t) => [campo === "corCeu" ? t.ceu : t.sombra, t.nome]);
  const [ceu, sombra] = coresDoTema();
  return Object.entries({ ...EXTRAS, [misturar(sombra, "#ffffff", 0.45)]: "Sombra do site, mais clara", [sombra]: "Sombra do site", [ceu]: "Céu do site" }).reverse();
}

/* ---------- a folha, montada na primeira vez ---------- */
let abrir = null;
function montar() {
  let campo = "", rotulo = "", aoUsar = null, atual = "", hex = "", hsv = { h: 0, s: 0, v: 0 }, passos = [], fonte = "", quando = 0, quadro = 0, espera = 0, cancelou = false, endereco = "";

  const titulo = criar("h2", { id: "cor-titulo" });
  const previa = criar("div", { class: "cor-previa", "aria-hidden": "true" });
  const amostra = (nome) => criar("span", { class: "cor-metade" }, criar("span", {}, nome));
  const [ladoAtual, ladoNova] = [amostra("Atual"), amostra("Nova")];
  const voltarAtual = botao({ class: "cor-voltar" }, () => escolher(atual, "atual"), ladoAtual);
  const desfaz = botao({ class: "secundario" }, () => {
    const p = passos.pop();
    fonte = "";
    if (p) ({ hex, hsv } = p);
    pedirQuadro();
    if (!passos.length) intensidade.focus({ preventScroll: true });
  }, "Desfazer");

  const regua = (nome, max) => criar("input", { type: "range", min: 0, max, step: 1, "aria-label": nome });
  const intensidade = regua("Intensidade da cor", 100), claridade = regua("Claridade da cor", 100), matiz = regua("Matiz", 360);
  matiz.className = "cor-matiz";
  const mira = criar("span", { class: "cor-mira" });
  const area = criar("div", { class: "cor-area" }, intensidade, claridade, mira);

  const codigo = criar("input", { type: "text", id: "cor-hex", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", enterkeyhint: "done", "aria-describedby": "cor-hex-dica" });
  const dica = criar("p", { class: "dica", id: "cor-hex-dica", role: "status" });
  const contaGotas = "EyeDropper" in window ? [botao({ class: "secundario" }, async () => {
    try { escolher((await new window.EyeDropper().open()).sRGBHex, "tela"); } catch { /* a pessoa desistiu */ }
  }, "Pegar da tela")] : [];
  const nota = criar("p", { class: "cor-nota" });
  const falada = criar("p", { class: "so-leitor", role: "status" });
  const lista = (nome) => { const l = criar("div", { class: "cor-lista" }); return { l, caixa: criar("div", { class: "cor-grupo", role: "group", "aria-label": nome }, criar("p", { class: "legenda", "aria-hidden": "true" }, nome), l) }; };
  const sugeridas = lista("Sugestões"), recentes = lista("Usadas há pouco");

  const folha = criar("dialog", { class: "folha folha-cor", "aria-labelledby": "cor-titulo" }, criar("div", { class: "folha-corpo" },
    criar("div", { class: "folha-topo" }, titulo, botao({ class: "folha-fechar" }, () => { cancelou = true; }, "Cancelar")),
    criar("div", { class: "folha-rolagem" },
      previa, criar("div", { class: "cor-compara" }, voltarAtual, ladoNova, desfaz), area, matiz, nota,
      criar("div", { class: "cor-codigo" }, criar("label", { for: "cor-hex" }, "Código da cor (hex)"), codigo, ...contaGotas, dica), sugeridas.caixa, recentes.caixa),
    botao({ class: "principal" }, usar, "Usar esta cor"), falada));
  document.body.append(folha);
  prepararFolha(folha);

  /* ---------- mudar a cor de dentro da folha ---------- */
  /** Guarda um passo do desfazer. Movimento seguido na mesma peça conta como um só. */
  function passo(de) {
    const agora = performance.now();
    if (de !== fonte || agora - quando > 800) passos = [...passos.slice(-49), { hex, hsv }];
    [fonte, quando] = [de, agora];
  }
  function mexer(parte, de) {
    passo(de);
    hsv = { ...hsv, ...parte };
    hex = hsvParaHex(hsv);
    pedirQuadro();
  }
  function escolher(cor, de) {
    if (cor !== hex) { passo(de); fonte = de === "hex" ? de : ""; hsv = hexParaHsv(cor, hsv); hex = cor; }
    pedirQuadro();
  }
  // Vários movimentos no mesmo quadro viram um desenho só.
  function pedirQuadro() { quadro ||= requestAnimationFrame(() => { quadro = 0; desenhar(); }); }

  function desenhar() {
    const { h, s, v } = hsv, nome = nomeDaCor(hex);
    folha.style.setProperty("--nova", hex);
    folha.style.setProperty("--matiz", h.toFixed(1));
    mira.style.left = `${s}%`;
    mira.style.top = `${100 - v}%`;
    [intensidade.value, claridade.value, matiz.value] = [s, v, h];
    intensidade.setAttribute("aria-valuetext", `${Math.round(s)}%, ${nome}`);
    claridade.setAttribute("aria-valuetext", `${Math.round(v)}%, ${nome}`);
    matiz.setAttribute("aria-valuetext", `${Math.round(h)} graus, ${nome}`);
    ladoNova.style.color = contraste("#ffffff", hex) > contraste("#12181f", hex) ? "#ffffff" : "#12181f";
    if (fonte !== "hex") { codigo.value = hex.toUpperCase(); erroNoCodigo(false); }
    desfaz.disabled = !passos.length;
    const cores = doSite(campo) ? coresCom(campo, hex) : null;
    if (cores) for (const [k, c] of Object.entries(cores)) previa.style.setProperty(k, c);
    const t = notaDaCor(campo, hex, cores);
    if (nota.textContent !== t) nota.textContent = t;
    // O leitor de tela ouve só depois que a mão para.
    clearTimeout(espera);
    espera = setTimeout(() => {
      if (falada.textContent !== t) falada.textContent = t;
      for (const b of folha.querySelectorAll(".cor-lista button")) b.setAttribute("aria-pressed", b.dataset.cor === hex);
    }, 350);
  }

  /* ---------- área: arrastar ou usar as setas ---------- */
  let caixa = null;
  const apontar = (e) => {
    const parte = (n) => Math.min(100, Math.max(0, n * 100));
    mexer({ s: parte((e.clientX - caixa.left) / caixa.width), v: 100 - parte((e.clientY - caixa.top) / caixa.height) }, "area");
  };
  area.addEventListener("pointerdown", (e) => {
    if (e.button || caixa) return;
    e.preventDefault();
    caixa = area.getBoundingClientRect();
    area.setPointerCapture(e.pointerId);
    intensidade.focus({ preventScroll: true });
    fonte = "";
    apontar(e);
  });
  area.addEventListener("pointermove", (e) => { if (caixa && area.hasPointerCapture(e.pointerId)) apontar(e); });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) area.addEventListener(t, () => { caixa = null; });
  area.addEventListener("keydown", (e) => {
    const [ds, dv] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key] ?? [0, 0];
    if (!ds && !dv) return;
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1, limite = (x) => Math.min(100, Math.max(0, x));
    // O foco acompanha o eixo, para o leitor de tela falar o valor que mudou.
    (ds ? intensidade : claridade).focus({ preventScroll: true });
    mexer({ s: limite(hsv.s + ds * n), v: limite(hsv.v + dv * n) }, "setas");
  });
  intensidade.addEventListener("input", () => mexer({ s: Number(intensidade.value) }, "intensidade"));
  claridade.addEventListener("input", () => mexer({ v: Number(claridade.value) }, "claridade"));
  matiz.addEventListener("pointerdown", () => { fonte = ""; });
  matiz.addEventListener("input", () => mexer({ h: Number(matiz.value) }, "matiz"));

  /* ---------- código ---------- */
  function erroNoCodigo(sim) {
    codigo.toggleAttribute("aria-invalid", sim);
    if (sim) codigo.setAttribute("aria-invalid", "true");
    dica.classList.toggle("erro", sim);
    const t = sim ? "Esse código não é uma cor. Use 6 dígitos, de 0 a 9 e de A a F, como #E49BB4." : "Pode colar com ou sem #.";
    if (dica.textContent !== t) dica.textContent = t;
  }
  /** Confere o que está escrito. Devolve falso e mostra o erro se não for uma cor. */
  function conferirCodigo() {
    const cor = lerHex(codigo.value);
    if (!cor) { erroNoCodigo(true); return false; }
    escolher(cor, "hex");
    fonte = "";
    pedirQuadro();
    return true;
  }
  codigo.addEventListener("input", () => {
    // Com 3 dígitos a pessoa pode estar no meio de 6, então o código curto só vale ao sair ou confirmar.
    const cor = codigo.value.replace(/[\s#;]/g, "").length === 6 ? lerHex(codigo.value) : null;
    if (cor) { erroNoCodigo(false); escolher(cor, "hex"); }
    else if (/[^0-9a-f\s#;]/i.test(codigo.value) || codigo.value.replace(/[\s#;]/g, "").length > 6) erroNoCodigo(true);
    else erroNoCodigo(false);
  });
  codigo.addEventListener("focus", () => codigo.select());
  codigo.addEventListener("change", conferirCodigo);
  codigo.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (!conferirCodigo()) animar(codigo, "treme"); } });

  /* ---------- confirmar e fechar ---------- */
  function usar() {
    if (!conferirCodigo()) { codigo.focus(); animar(codigo, "treme"); return; }
    folha.close();
  }
  folha.addEventListener("cancel", () => { cancelou = true; });
  folha.addEventListener("close", () => {
    cancelAnimationFrame(quadro);
    clearTimeout(espera);
    quadro = 0;
    // Tocar fora ou puxar a folha para baixo também vale, para ninguém perder a cor. Cancelar, Esc e o voltar do celular descartam.
    if (cancelou || location.hash !== endereco || hex === atual) return;
    memoria.gravar(CHAVE, [...new Set([hex, atual, ...usadas()])].slice(0, MAXIMO));
    if (aoUsar) { aoUsar(hex); return; }
    mudar({ [campo]: hex });
    vibrar();
    avisar(`${rotulo}: ${nomeDaCor(hex)}, ${hex.toUpperCase()}.`, { rotulo: "Desfazer", fazer: desfazer });
  });

  const pastilha = ([cor, nome]) => {
    const b = botao({ "aria-label": `${nome}, ${cor.toUpperCase()}`, title: nome, "data-cor": cor }, () => { vibrar(6); escolher(cor, "lista"); });
    b.style.setProperty("--cor", cor);
    return b;
  };
  return (qual, nome, { cor = prefs()[qual], aoUsar: f = null } = {}) => {
    [campo, rotulo, aoUsar, atual, hex, hsv, passos, fonte, cancelou, endereco] = [qual, nome, f, cor, cor, hexParaHsv(cor), [], "", false, location.hash];
    titulo.textContent = nome;
    voltarAtual.setAttribute("aria-label", `Voltar para a cor atual, ${nomeDaCor(atual)}, ${atual.toUpperCase()}`);
    ladoAtual.style.background = atual;
    ladoAtual.style.color = contraste("#ffffff", atual) > contraste("#12181f", atual) ? "#ffffff" : "#12181f";
    previa.removeAttribute("style");
    previa.classList.toggle("so-onibus", !doSite(campo));
    previa.innerHTML = doSite(campo)
      ? '<span class="cor-previa-topo">De que lado eu sento?</span><span class="cor-previa-corpo"><span>Sente do lado <b>esquerdo</b></span><i>Ver o lado</i></span>'
      : `<svg viewBox="-3 -12 212 126" width="152" height="90">${desenharLateral({ ...prefs(), [campo]: "var(--nova)" })}</svg>`;
    sugeridas.l.replaceChildren(...sugestoes(campo).map(pastilha));
    const antigas = usadas();
    recentes.caixa.hidden = !antigas.length;
    recentes.l.replaceChildren(...antigas.map((c) => pastilha([c, nomeDaCor(c)])));
    desenhar();
    abrirFolha(folha);
    folha.querySelector(".folha-rolagem").scrollTop = 0;
  };
}

/**
 * Abre o seletor. Sem aoUsar, a cor vai direto para as preferências, com aviso e Desfazer.
 * @param {"corCeu"|"corSombra"|"onibus"|"corFaixa"} campo decide a prévia, as sugestões e a nota de leitura
 * @param {string} titulo
 * @param {{cor?:string, aoUsar?:(hex:string) => void}} [o] cor: de onde começa. aoUsar: recebe a cor escolhida no lugar das preferências
 */
export function abrirSeletor(campo, titulo, o) { abrir ??= montar(); abrir(campo, titulo, o); }

const ids = new Map();
/** Botão que mostra a cor guardada, se atualiza sozinho e abre o seletor. Pode ser criado mais de uma vez para o mesmo campo. */
export function seletorDeCor(campo, rotulo, titulo = rotulo) {
  const bola = comDesenho("", "cor-bola"), codigo = criar("small", {});
  const mostrar = (v) => { bola.style.background = v[campo]; codigo.textContent = v[campo].toUpperCase(); };
  const vez = (ids.get(campo) ?? 0) + 1;
  ids.set(campo, vez);
  aoMudar(mostrar);
  mostrar(prefs());
  return botao({ class: "cor-livre", id: vez > 1 ? `v-${campo}-${vez}` : `v-${campo}`, "aria-haspopup": "dialog" }, () => abrirSeletor(campo, titulo), bola, criar("span", {}, rotulo, codigo));
}
