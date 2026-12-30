// Linhas que não estão no GTFS da Prefeitura, uma por arquivo em complemento/. O formato está em complemento/LEIA-ME.md.
import fs from "node:fs";
import path from "node:path";
import { distancia } from "../docs/calculo.js";

export const codificar = (tracado) => {
  let [la, lo] = [0, 0];
  return tracado.flatMap(([lat, lon]) => {
    const [a, b] = [Math.round(lat * 1e5), Math.round(lon * 1e5)];
    const r = [a - la, b - lo];
    [la, lo] = [a, b];
    return r;
  });
};
const chave = (n) => String(n).trim().toUpperCase();

/** Confere uma linha e devolve o que vai para o site. Lança erro com o motivo se algo estiver errado. */
export function conferir(l) {
  const exigir = (certo, motivo) => { if (!certo) throw new Error(`Complemento ${l?.id ?? "sem id"}: ${motivo}`); };
  exigir(/^[\w-]+$/.test(l.id ?? ""), "id só pode ter letras, números, hífen e sublinhado");
  exigir(typeof l.numero === "string" && l.numero.trim() && typeof l.nome === "string" && l.nome.trim(), "faltam numero e nome, em texto");
  exigir(/^\d{4}-\d\d-\d\d$/.test(l.data ?? ""), "data precisa ser AAAA-MM-DD");
  exigir(Array.isArray(l.sentidos) && l.sentidos.length >= 1 && l.sentidos.length <= 2, "precisa de um ou dois sentidos");
  const sentidos = l.sentidos.map((s) => {
    exigir(typeof s.destino === "string" && s.destino, "sentido sem destino");
    exigir(s.tracado?.length >= 2 && s.tracado.every(([a, b]) => a > -23.2 && a < -22.4 && b > -44 && b < -42.8), "traçado curto ou fora da região do Rio");
    exigir(s.paradas?.length >= 2, "precisa de duas paradas ou mais");
    s.paradas.forEach(([nome, vertice, t], i) => {
      exigir(typeof nome === "string" && nome && Number.isInteger(vertice) && vertice >= 0 && vertice < s.tracado.length && Number.isFinite(t), `parada ${i + 1} inválida`);
      exigir(!i || (vertice > s.paradas[i - 1][1] && t > s.paradas[i - 1][2]), `parada ${i + 1} fora de ordem`);
    });
    for (let i = 1; i < s.tracado.length; i++) {
      const [a, b] = [s.tracado[i - 1], s.tracado[i]].map(([lat, lon]) => ({ lat, lon }));
      exigir(distancia(a, b) < 5000, `salto de mais de 5 km no traçado, no ponto ${i + 1}`);
    }
    return { destino: s.destino, circular: s.circular === true, paradas: s.paradas.map(([n, v, t]) => [n, v, Math.round(t)]), tracado: codificar(s.tracado) };
  });
  exigir(l.fonte === undefined || l.fonte === "mapa", "fonte só pode ser \"mapa\"");
  exigir(l.substitui === undefined || (l.fonte === "mapa" && Array.isArray(l.substitui)), "só linha do mapa pode substituir uma oficial");
  exigir(l.rotas === undefined || (l.fonte === "mapa" && Array.isArray(l.rotas)), "só linha do mapa pode ter outros códigos");
  const linha = [l.id, l.numero.trim(), l.nome.trim(), l.outro ?? "", l.data];
  if (l.fonte) linha.push(l.fonte);
  // Os códigos antigos vão para o site porque a busca de caminhos ainda responde com eles.
  const antigos = [...(l.substitui ?? []), ...(l.rotas ?? [])].filter((r) => r !== l.id);
  if (antigos.length) linha.push(antigos);
  return { linha, sentidos, substitui: l.substitui ?? [] };
}

/** Junta os complementos às linhas oficiais. Se a Prefeitura passar a publicar a linha, vale a dela.
 * Linha do mapa oficial pode substituir a do GTFS (campo substitui) enquanto o mapa for mais novo que o arquivo. */
export function juntar(todas, complementos, dataGtfs = "") {
  const fora = new Set(complementos.filter((c) => c.linha[4] > dataGtfs).flatMap((c) => c.substitui));
  const oficiais = todas.filter((l) => !fora.has(l[0]));
  const usados = new Set(oficiais.flatMap((l) => [l[0], l[1], l[3]]).filter(Boolean).map(chave));
  const aceitos = [];
  const dispensados = [];
  for (const c of complementos) {
    const nomes = [c.linha[0], c.linha[1]].map(chave);
    if (nomes.some((n) => usados.has(n))) { dispensados.push(c.linha[1]); continue; }
    nomes.forEach((n) => usados.add(n));
    aceitos.push(c);
  }
  return { oficiais, aceitos, dispensados };
}

export const lerComplementos = (pasta) => (fs.existsSync(pasta) ? fs.readdirSync(pasta) : []).filter((n) => n.endsWith(".json")).sort()
  .map((n) => conferir(JSON.parse(fs.readFileSync(path.join(pasta, n), "utf8"))));
