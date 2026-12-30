// Transforma o GTFS da Prefeitura nos arquivos pequenos de docs/dados.
// Uso: node scripts/gerar-dados.mjs <pasta com o GTFS aberto> [--aceitar-queda]
// Só grava depois de conferir tudo. Se algo falhar, os dados anteriores ficam como estavam.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { distancia } from "../docs/calculo.js";
import { abrirSentido } from "../docs/dados.js";
import { codificar, juntar, lerComplementos } from "./complemento.mjs";
import { conferirDestinos } from "./destinos.mjs";

const [pasta, opcao] = process.argv.slice(2);
if (!pasta) throw new Error("Uso: node scripts/gerar-dados.mjs <pasta do GTFS> [--aceitar-queda]");
const SAIDA = path.join(import.meta.dirname, "../docs/dados");
const COMPLEMENTO = path.join(import.meta.dirname, "../complemento");
const TOLERANCIA = 5; // metros
const QUEDA_MAXIMA = 0.1; // parte das linhas que pode sumir de uma vez sem parecer arquivo quebrado

const separar = (l) => (l.includes('"')
  ? [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1]?.replaceAll('""', '"') ?? m[2]).trim())
  : l.split(","));
async function* csv(nome) {
  let campos;
  for await (const l of readline.createInterface({ input: fs.createReadStream(path.join(pasta, nome)), crlfDelay: Infinity })) {
    if (!l) continue;
    const c = separar(l.replace(/^\uFEFF/, ""));
    if (!campos) campos = c;
    else yield Object.fromEntries(campos.map((k, i) => [k, c[i] ?? ""]));
  }
}
const tudo = async (nome) => { const v = []; for await (const x of csv(nome)) v.push(x); return v; };
const segundos = (t) => t.split(":").reduce((s, n) => s * 60 + Number(n), 0);
const inteiro = (n) => Math.round(n * 1e5);

/* ---------- bairros ---------- */
const bairros = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "bairros.json"), "utf8"));
const dentro = (aneis, { lat, lon }) => {
  let d = false;
  for (const a of aneis) for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [a[i], a[j]];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) d = !d;
  }
  return d;
};

/* ---------- leitura ---------- */
const rotas = await tudo("routes.txt");
const viagens = await tudo("trips.txt");
const paradas = new Map();
for (const p of await tudo("stops.txt")) {
  const q = { nome: p.stop_name.replace(/^Ponto Final:\s*/, "").replace(/^BRS [\d,I ]+:\s*/, "").replace(/\s*::\s*(?:(Linhas|Sentido):?)?/g, (_, p) => (p ? `, ${p.toLowerCase()}` : ", ")), lat: Number(p.stop_lat), lon: Number(p.stop_lon) };
  q.bairro = bairros.find((b) => dentro(b.aneis, q))?.nome ?? "";
  paradas.set(p.stop_id, q);
}
const tracados = new Map();
for await (const s of csv("shapes.txt")) {
  if (!tracados.has(s.shape_id)) tracados.set(s.shape_id, []);
  tracados.get(s.shape_id).push({ n: Number(s.shape_pt_sequence), lat: Number(s.shape_pt_lat), lon: Number(s.shape_pt_lon), d: Number(s.shape_dist_traveled) });
}
for (const t of tracados.values()) t.sort((a, b) => a.n - b.n);

// Para cada linha e sentido, o traçado com mais viagens e uma viagem que o usa.
const grupos = new Map();
for (const v of viagens) {
  const k = `${v.route_id}|${v.direction_id}`;
  if (!grupos.has(k)) grupos.set(k, new Map());
  const g = grupos.get(k);
  g.set(v.shape_id, [...(g.get(v.shape_id) ?? []), v]);
}
const escolhidas = new Map([...grupos].map(([k, g]) => {
  const v = [...g.values()].sort((a, b) => b.length - a.length)[0];
  return [k, v.find((x) => x.service_id === "U_REG") ?? v[0]];
}));
const passagens = new Map([...escolhidas.values()].map((v) => [v.trip_id, []]));
for await (const h of csv("stop_times.txt")) passagens.get(h.trip_id)?.push(h);

/* ---------- traçado ---------- */
function simplificar(p) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)];
  const k = Math.cos(a.lat * Math.PI / 180) * 111320;
  const xy = (q) => [(q.lon - a.lon) * k, (q.lat - a.lat) * 111320];
  const [bx, by] = xy(b);
  const l2 = bx * bx + by * by;
  let [maior, onde] = [0, 0];
  for (let i = 1; i < p.length - 1; i++) {
    const [x, y] = xy(p[i]);
    const u = l2 ? Math.max(0, Math.min(1, (x * bx + y * by) / l2)) : 0;
    const d = Math.hypot(x - u * bx, y - u * by);
    if (d > maior) [maior, onde] = [d, i];
  }
  return maior <= TOLERANCIA ? [a, b] : [...simplificar(p.slice(0, onde + 1)).slice(0, -1), ...simplificar(p.slice(onde))];
}
function naDistancia(t, d) {
  const i = t.findIndex((q) => q.d >= d);
  if (i <= 0) return { ...(i ? t.at(-1) : t[0]), d };
  const [a, b] = [t[i - 1], t[i]];
  const u = (d - a.d) / (b.d - a.d);
  return { lat: a.lat + (b.lat - a.lat) * u, lon: a.lon + (b.lon - a.lon) * u, d };
}

const avisos = [];
function montar(v, rota) {
  const h = passagens.get(v.trip_id).sort((a, b) => a.stop_sequence - b.stop_sequence);
  const t = tracados.get(v.shape_id);
  if (!t || h.length < 2) { avisos.push(`${rota.route_short_name}: sem traçado ou sem paradas`); return null; }
  const vertices = [];
  const lista = [];
  const inicio = segundos(h[0].arrival_time);
  h.forEach((x, i) => {
    const p = paradas.get(x.stop_id);
    const aqui = naDistancia(t, Number(x.shape_dist_traveled));
    if (distancia(p, aqui) > 300) avisos.push(`${rota.route_short_name}: ${p.nome} a ${Math.round(distancia(p, aqui))} m do traçado`);
    if (!i) vertices.push(aqui);
    else {
      const de = vertices.at(-1);
      vertices.push(...simplificar([de, ...t.filter((q) => q.d > de.d && q.d < aqui.d), aqui]).slice(1));
    }
    lista.push([p.nome, vertices.length - 1, segundos(x.arrival_time) - inicio]);
  });
  const circular = distancia(paradas.get(h[0].stop_id), paradas.get(h.at(-1).stop_id)) < 200;
  // Nomes repetidos ficam distinguíveis no seletor.
  const vezes = {};
  const total = lista.reduce((m, [n]) => ({ ...m, [n]: (m[n] ?? 0) + 1 }), {});
  lista.forEach((x, i) => {
    const n = x[0];
    if (total[n] < 2) return;
    vezes[n] = (vezes[n] ?? 0) + 1;
    const pontas = circular && total[n] === 2;
    x[0] = pontas && (i === lista.length - 1 || vezes[n] === 1 && i === 0) ? `${n} (${i ? "chegada" : "saída"})`
      : pontas ? `${n} (${vezes[n] === 1 ? "ida" : "volta"})` : `${n} (${vezes[n]}ª parada)`;
  });
  return { destino: v.trip_headsign, circular, paradas: lista, tracado: codificar(vertices.map((q) => [q.lat, q.lon])) };
}

/* ---------- montagem ---------- */
const arquivos = new Map(); // caminho em docs/dados e conteúdo
const linhas = [];
for (const r of rotas) {
  const sentidos = ["0", "1"].map((d) => escolhidas.get(`${r.route_id}|${d}`)).filter(Boolean).map((v) => montar(v, r)).filter(Boolean);
  if (!sentidos.length) continue;
  // LECD é um código provisório: o número que aparece no ônibus vem na descrição.
  const trocado = r.route_short_name.startsWith("LECD") && r.route_desc;
  linhas.push([r.route_id, trocado ? r.route_desc : r.route_short_name, r.route_long_name, trocado ? r.route_short_name : r.route_desc]);
  arquivos.set(`linha/${r.route_id}.json`, sentidos);
}
const oficiais = linhas.length;
const anterior = fs.existsSync(path.join(SAIDA, "linhas.json")) ? JSON.parse(fs.readFileSync(path.join(SAIDA, "linhas.json"), "utf8")) : null;
const antes = anterior ? anterior.oficiais ?? anterior.linhas.length : 300;
if (oficiais < antes * (1 - QUEDA_MAXIMA) && opcao !== "--aceitar-queda") {
  throw new Error(`O arquivo novo tem ${oficiais} linhas e o anterior tinha ${antes}. Parece incompleto, então nada foi gravado. Se for isso mesmo, use --aceitar-queda.`);
}

const arquivo = fs.statSync(path.join(pasta, "feed_info.txt")).mtime.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const { oficiais: mantidas, aceitos, dispensados } = juntar(linhas, lerComplementos(COMPLEMENTO), arquivo);
for (const l of linhas) if (!mantidas.includes(l)) arquivos.delete(`linha/${l[0]}.json`);
linhas.splice(0, linhas.length, ...mantidas);
for (const c of aceitos) {
  linhas.push(c.linha);
  arquivos.set(`linha/${c.linha[0]}.json`, c.sentidos);
}
const destinos = [];
// Vale também para as linhas que vêm do mapa, porque ele repete o erro.
for (const [id, numero] of linhas) {
  const sentidos = arquivos.get(`linha/${id}.json`);
  const estado = conferirDestinos(sentidos.map((s) => {
    const { tracado } = abrirSentido(s);
    const ponta = (i) => ({ nome: s.paradas.at(i)[0], bairro: bairros.find((b) => dentro(b.aneis, tracado.at(i)))?.nome ?? "" });
    return { destino: s.destino, circular: s.circular, inicio: ponta(0), fim: ponta(-1) };
  }));
  if (estado === "certo") continue;
  const quais = sentidos.map((s) => `"${s.destino}" vai de ${s.paradas[0][0]} até ${s.paradas.at(-1)[0]}`).join("; ");
  if (estado === "trocado") [sentidos[0].destino, sentidos[1].destino] = [sentidos[1].destino, sentidos[0].destino];
  destinos.push(`${numero}: ${estado === "trocado" ? "destinos trocados na origem, corrigidos aqui" : "destino parece ao contrário, confira"} (${quais})`);
}
linhas.sort((a, b) => a[1].localeCompare(b[1], "pt", { numeric: true }));
const [info] = await tudo("feed_info.txt");
const validoAte = info.feed_end_date.replace(/(\d{4})(\d\d)(\d\d)/, "$1-$2-$3");
arquivos.set("linhas.json", { arquivo, validoAte, oficiais, linhas });

const media = (v) => [v.reduce((s, p) => s + p.lat, 0) / v.length, v.reduce((s, p) => s + p.lon, 0) / v.length].map(inteiro);
const juntos = Map.groupBy([...paradas.values()], (p) => `${p.nome}|${p.bairro}`);
arquivos.set("locais.json", [
  ...bairros.map((b) => [b.nome, "", [...paradas.values()].filter((p) => p.bairro === b.nome)]).filter((x) => x[2].length).map(([n, b, v]) => [n, b, ...media(v)]),
  ...[...juntos.values()].map((v) => [v[0].nome, v[0].bairro || "fora do município", ...media(v)]),
].sort((a, b) => a[0].localeCompare(b[0], "pt", { numeric: true })));

/* ---------- escrita ---------- */
fs.rmSync(path.join(SAIDA, "linha"), { recursive: true, force: true });
fs.mkdirSync(path.join(SAIDA, "linha"), { recursive: true });
for (const [nome, dados] of arquivos) fs.writeFileSync(path.join(SAIDA, nome), JSON.stringify(dados));

console.log(`${oficiais} linhas da Prefeitura, ${aceitos.length} complementares, arquivo de ${arquivo}, válido até ${validoAte}`);
if (dispensados.length) console.log("Complementos dispensados, porque a Prefeitura já publica:", dispensados.join(", "));
if (destinos.length) console.log(`Destinos:\n${destinos.join("\n")}`);
if (avisos.length) console.log(`${avisos.length} avisos`, avisos.slice(0, 15));
