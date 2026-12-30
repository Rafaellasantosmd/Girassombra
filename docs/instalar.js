// Instalação no celular, uso sem internet e troca de versão. O trabalho de guardar os arquivos fica em sw.js.
import { $, avisar, memoria } from "./base.js";
import { linhas } from "./viagem.js";
import { aoEntrar } from "./telas.js";

const DADOS = "girassombra-dados"; // o mesmo nome de sw.js
const instalado = () => matchMedia("(display-mode:standalone)").matches || navigator.standalone === true;
const ehApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let convite = null;

function mostrarInstalar() {
  const pronto = instalado();
  $("instalar").hidden = pronto || !convite;
  $("instalar-estado").textContent = pronto ? "Você já está usando o Girassombra instalado."
    : convite ? "Fica com ícone na tela inicial e abre em tela cheia. Não ocupa quase nada."
    : ehApple ? "No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”. O app instalado começa sem as suas viagens: leve com o código, em “O que está guardado”."
    : "No menu do navegador, procure “Instalar app” ou “Adicionar à tela inicial”. Se não aparecer, este navegador não instala sites.";
  $("resumo-instalar").textContent = pronto ? "Instalado" : "Ícone na tela inicial e uso sem internet";
}

async function contarLinhas() {
  const total = (await linhas()).linhas.length;
  const guardadas = (await (await caches.open(DADOS)).keys()).filter((r) => r.url.includes("/dados/linha/")).length;
  $("baixar-estado").textContent = guardadas >= total ? "Todas as linhas estão guardadas neste aparelho." : `As linhas que você abre já ficam guardadas: ${guardadas} de ${total}. Baixar todas usa cerca de 1,5 MB de internet.`;
  $("baixar").hidden = guardadas >= total;
}

async function baixarTudo() {
  const barra = $("baixar-barra"), b = $("baixar");
  b.disabled = true;
  barra.hidden = false;
  try {
    const { linhas: lista } = await linhas(), c = await caches.open(DADOS);
    const urls = ["dados/linhas.json", "dados/locais.json", ...lista.map((l) => `dados/linha/${encodeURIComponent(l.id)}.json`)].map((u) => new URL(u, document.baseURI).href);
    const fila = [...urls];
    let feitas = 0;
    // Oito por vez: rápido sem travar a conexão de quem está na rua.
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let u; (u = fila.shift());) {
        const r = await fetch(u);
        if (!r.ok) throw new Error(`${u}: ${r.status}`);
        await c.put(u, r);
        barra.value = ++feitas / urls.length;
      }
    }));
    avisar("Pronto. O cálculo de todas as linhas funciona sem internet.");
  } catch (e) {
    console.error(e);
    avisar("A internet caiu no meio. O que já baixou está guardado, é só tentar de novo.");
  }
  b.disabled = false;
  barra.hidden = true;
  contarLinhas().catch(console.error);
}

export function prepararInstalar() {
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); convite = e; mostrarInstalar(); });
  addEventListener("appinstalled", () => { convite = null; mostrarInstalar(); avisar("Instalado. Procure o girassol na tela inicial."); });
  $("instalar").addEventListener("click", async () => { const c = convite; convite = null; await c.prompt(); mostrarInstalar(); });
  mostrarInstalar();

  if (!("serviceWorker" in navigator) || !("caches" in window)) { $("bloco-baixar").hidden = true; return; }
  $("baixar").addEventListener("click", baixarTudo);
  aoEntrar("ajustes/instalar", () => contarLinhas().catch(() => { $("baixar-estado").textContent = "Sem internet agora. Tente de novo quando voltar."; }));
  // Versão nova só entra quando a pessoa toca, para não trocar a tela no meio de uma consulta.
  const oferecer = (sw) => avisar("Tem versão nova do Girassombra.", { rotulo: "Atualizar", fazer: () => { navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true }); sw.postMessage("assumir"); } });
  navigator.serviceWorker.register("sw.js").then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) oferecer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const novo = reg.installing;
      novo?.addEventListener("statechange", () => { if (novo.state === "installed" && navigator.serviceWorker.controller) oferecer(novo); });
    });
  }).catch((e) => console.warn("Sem uso offline:", e));
}
