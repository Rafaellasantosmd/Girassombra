// Peças usadas por todas as telas: elementos, memória do aparelho, aviso rápido, vibração e folhas que sobem de baixo.
export const $ = (id) => document.getElementById(id);
export const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const texto = (t, max) => String(t).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

export function criar(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, x] of Object.entries(atributos)) if (x !== false && x !== undefined) el.setAttribute(k, x === true ? "" : x);
  el.append(...filhos);
  return el;
}
/** Desenho em SVG, fora do leitor de tela. */
export const comDesenho = (svg, classe) => { const s = criar("span", { class: classe, "aria-hidden": "true" }); s.innerHTML = svg; return s; };
export const botao = (atributos, aoTocar, ...filhos) => { const b = criar("button", { type: "button", ...atributos }, ...filhos); b.addEventListener("click", aoTocar); return b; };

/* ---------- memória do aparelho ---------- */
export const memoria = {
  funciona: true,
  ler(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  gravar(k, v) { try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); this.funciona = true; } catch { this.funciona = false; } },
};

/* ---------- horário do Rio ---------- */
/** "2026-12-30T08:00" no relógio do Rio, qualquer que seja o fuso do aparelho. */
export const agoraNoRio = (soma = 0) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })
  .format(new Date(Date.now() + soma)).replace(" ", "T");
export const dataBR = (d) => d.split("-").reverse().join("/");
/** "hoje", "amanhã" ou "em 30/12/2026". */
export function diaFalado(dia) {
  if (dia === agoraNoRio().slice(0, 10)) return "hoje";
  if (dia === agoraNoRio(864e5).slice(0, 10)) return "amanhã";
  return `em ${dataBR(dia)}`;
}

/* ---------- movimento e vibração ---------- */
const vezes = new WeakMap();
const menosMovimento = matchMedia("(prefers-reduced-motion:reduce)");
export const parado = () => menosMovimento.matches || document.documentElement.hasAttribute("data-parado");
export const toque = { ligado: true, existe: "vibrate" in navigator };
export function vibrar(ms = 10) { if (toque.ligado && toque.existe && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); }
/** Tela larga, com as abas em cima. Celular em "Site para computador" não conta (ver index.html). */
export const telaLarga = () => innerWidth >= 672 && !document.documentElement.hasAttribute("data-celular");
/** Roda a animação de uma classe uma vez. A classe sai no fim: se ficasse, a animação voltaria toda vez que a tela reaparece. */
export function animar(el, classe) {
  el.classList.remove(classe);
  if (parado()) return;
  void el.offsetWidth;
  el.classList.add(classe);
  const finitas = el.getAnimations({ subtree: true }).filter((a) => a.effect.getComputedTiming().iterations !== Infinity);
  const vez = (vezes.get(el) ?? 0) + 1;
  vezes.set(el, vez);
  Promise.allSettled(finitas.map((a) => a.finished)).then(() => { if (vezes.get(el) === vez) el.classList.remove(classe); });
}

/* ---------- aviso rápido ---------- */
let relogio, mostradoEm = 0;
/** Ao trocar de tela, tira o aviso que já foi lido. */
export function limparAviso() { if (Date.now() - mostradoEm > 1000 && !$("recado-acao").childElementCount) $("recado").hidden = true; }
/** @param {string} t @param {{rotulo:string, fazer:() => void}} [acao] */
export function avisar(t, acao) {
  const caixa = $("recado");
  clearTimeout(relogio);
  mostradoEm = Date.now();
  $("recado-texto").textContent = "";
  $("recado-acao").replaceChildren();
  caixa.hidden = false;
  requestAnimationFrame(() => {
    $("recado-texto").textContent = memoria.funciona ? t : `${t} Este navegador não deixa guardar, então vale só até fechar.`;
    if (acao) $("recado-acao").append(botao({}, () => { sumir(); acao.fazer(); }, acao.rotulo));
    animar(caixa, "chega");
  });
  const sumir = () => { clearTimeout(relogio); caixa.hidden = true; };
  // Com botão, dá mais tempo e espera quem está com o foco ou o dedo nele.
  const tentar = () => (caixa.matches(":hover,:focus-within") ? (relogio = setTimeout(tentar, 2000)) : sumir());
  relogio = setTimeout(tentar, acao ? 10000 : 4500);
}

/** Abre o compartilhar do aparelho ou copia o link. @param {string} texto @param {string} endereco parte depois do # */
export async function repassar(texto, endereco) {
  const url = location.href.split("#")[0] + endereco;
  if (navigator.share) {
    try { await navigator.share({ title: "Girassombra", text: texto, url }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(`${texto} ${url}`); avisar("Link copiado. É só colar na conversa."); } catch { avisar("Este navegador não deixou copiar. Copie o endereço da página."); }
}

/* ---------- folhas que sobem de baixo ---------- */
export function abrirFolha(d) {
  d.style.removeProperty("--puxada");
  d.showModal();
  vibrar(6);
}
export function prepararFolha(d) {
  const topo = d.querySelector(".folha-topo");
  let inicio = null, desde = 0;
  // Tocar fora fecha. O conteúdo ocupa a folha toda, então só o fundo tem o próprio dialog como alvo.
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  d.querySelector(".folha-fechar")?.addEventListener("click", () => d.close());
  topo.addEventListener("pointerdown", (e) => { if (e.target.closest("button,input") || telaLarga()) return; inicio = e.clientY; desde = e.timeStamp; topo.setPointerCapture(e.pointerId); d.classList.add("puxando"); });
  topo.addEventListener("pointermove", (e) => { if (inicio !== null) d.style.setProperty("--puxada", `${Math.max(0, e.clientY - inicio)}px`); });
  const soltar = (e) => {
    if (inicio === null) return;
    const andou = e.clientY - inicio, rapido = andou / Math.max(1, e.timeStamp - desde) > 0.6;
    inicio = null;
    d.classList.remove("puxando");
    if (e.type === "pointerup" && (andou > 110 || (rapido && andou > 30))) d.close();
    else d.style.removeProperty("--puxada");
  };
  topo.addEventListener("pointerup", soltar);
  topo.addEventListener("pointercancel", soltar);
}
