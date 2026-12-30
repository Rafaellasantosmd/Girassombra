// Compara o mapa oficial de itinerários da Prefeitura com o GTFS e grava em complemento/ as linhas
// que faltam no GTFS e as que mudaram de trajeto depois dele.
// Uso: node scripts/itinerarios.mjs <pasta do GTFS> <AAAA-MM-DD do GTFS> [pasta de saída] [--medir]
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const BASE = "https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Hosted/Rede_%C3%94nibus_SPPO_";
const TRAJETOS = `${BASE}visualiza%C3%A7%C3%A3o/FeatureServer/1`;
const PONTOS = `${BASE}2_visualiza%C3%A7%C3%A3o/FeatureServer/0`;
const LONGE = 60; // metros: a partir daqui o trajeto é outro, não imprecisão do desenho
const MUDOU = 300; // metros de diferença somada para tratar a linha como alterada
const PERTO_DO_PONTO = 25; // metros entre o ponto e o eixo do trajeto
const VELOCIDADE = 5.6; // m/s, quando o ponto não aparece em nenhuma viagem do GTFS

/** Número que mudou no mapa e que o GTFS ainda publica com outro nome, ou que o passageiro conhece por outro número.
 * antigo: route_id do GTFS que esta linha substitui. */
// rotas: códigos que a mesma linha tem em outros arquivos da Prefeitura, como o que a Transitous usa.
const TROCAS = {
  212: { outro: "222", rotas: ["O0222AAA0A"] }, 454: { outro: "463", rotas: ["O0463AAA0A"] }, 459: { outro: "439", rotas: ["O0439AAA0A"] },
  453: { outro: "433", antigo: "O0433AAA0A" }, 391: { outro: "SV391", antigo: "O0391AAV0A", rotas: ["O0391AAA0A"] },
  SN552: { outro: "LECD149", antigo: "O0552AAN0A" }, LECD152: { numero: "498", antigo: "O0498AAA0A", rotas: ["O0498AAV0A"] },
  LECD156: { antigo: "O0856AAA0A" }, LECD157: { antigo: "O0826AAA0A" },
};
/** Nomes das circulares novas: o mapa só diz "Circular". */
const NOMES = { 811: "Santa Cruz - Distrito Industrial", 891: "Santa Cruz - Vitor Dumas", SN892: "São Benedito - Santa Cruz" };

const args = process.argv.slice(2);
const medir = args.includes("--medir");
const [pasta, dataGtfs, saida = path.join(import.meta.dirname, "../complemento")] = args.filter((a) => a !== "--medir");
if (!pasta || !/^\d{4}-\d\d-\d\d$/.test(dataGtfs ?? "")) throw new Error("Uso: node scripts/itinerarios.mjs <pasta do GTFS> <AAAA-MM-DD do GTFS> [saída] [--medir]");

/* ---------- geometria em metros ---------- */
const KX = 111320 * Math.cos(-22.9 * Math.PI / 180);
const KY = 110574;
const metros = (lon, lat) => [lon * KX, lat * KY];
const graus = ([x, y]) => [Math.round(y / KY * 1e5) / 1e5, Math.round(x / KX * 1e5) / 1e5];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const acumular = (l) => l.reduce((s, p, i) => (s.push(i ? s[i - 1] + dist(l[i - 1], p) : 0), s), []);
function densificar(l, passo) {
  const s = acumular(l);
  const r = [];
  for (let d = 0, i = 0; d <= s.at(-1); d += passo) {
    while (i < l.length - 2 && s[i + 1] < d) i++;
    const u = (d - s[i]) / (s[i + 1] - s[i] || 1);
    r.push([l[i][0] + (l[i + 1][0] - l[i][0]) * u, l[i][1] + (l[i + 1][1] - l[i][1]) * u]);
  }
  return r;
}
function malha(pontos, lado) {
  const m = new Map();
  pontos.forEach((p, i) => { const k = `${Math.floor(p[0] / lado)},${Math.floor(p[1] / lado)}`; m.set(k, [...(m.get(k) ?? []), i]); });
  return ([x, y]) => {
    const r = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) r.push(...(m.get(`${Math.floor(x / lado) + a},${Math.floor(y / lado) + b}`) ?? []));
    return r;
  };
}
/** Metros de a que passam longe de b. */
function fora(a, b) {
  const da = densificar(a, 25);
  const db = densificar(b, 25);
  const vizinhos = malha(db, LONGE);
  return da.filter((p) => !vizinhos(p).some((i) => dist(p, db[i]) < LONGE)).length * 25;
}
function simplificar(l, tol) {
  if (l.length < 3) return l;
  const [a, b] = [l[0], l.at(-1)];
  const n = dist(a, b);
  let [m, k] = [0, 0];
  for (let i = 1; i < l.length - 1; i++) {
    const d = n < 1 ? dist(a, l[i]) : Math.abs((b[0] - a[0]) * (l[i][1] - a[1]) - (b[1] - a[1]) * (l[i][0] - a[0])) / n;
    if (d > m) [m, k] = [d, i];
  }
  return m <= tol ? [a, b] : [...simplificar(l.slice(0, k + 1), tol).slice(0, -1), ...simplificar(l.slice(k), tol)];
}
const angulo = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const rumo = (a, b) => (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360;

/* ---------- mapa da Prefeitura ---------- */
async function pedir(url, q) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`${url}?${new URLSearchParams({ f: "json", ...q })}`, { signal: AbortSignal.timeout(90000) });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(`${r.status} ${JSON.stringify(d.error ?? "")}`);
      return d;
    } catch (e) { if (i === 3) throw e; await new Promise((f) => setTimeout(f, 5000 * (i + 1))); }
  }
}
async function camada(url, porVez) {
  const r = [];
  for (;;) {
    const d = await pedir(`${url}/query`, { where: "1=1", outFields: "*", outSR: 4326, geometryPrecision: 6, orderByFields: "fid", resultOffset: r.length, resultRecordCount: porVez });
    r.push(...d.features);
    if (!d.features.length || !d.exceededTransferLimit) return r;
  }
}
const editado = (await pedir(TRAJETOS, {})).editingInfo?.lastEditDate;
if (!editado) throw new Error("O mapa não informou a data da última edição.");
const dataMapa = new Date(editado).toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
if (dataMapa <= dataGtfs && !medir) { console.log(`GTFS de ${dataGtfs} é mais novo que o mapa de ${dataMapa}: nada a completar.`); process.exit(0); }
const [trajetos, pontosMapa] = [await camada(TRAJETOS, 200), await camada(PONTOS, 1000)];
if (trajetos.length < 700 || pontosMapa.length < 5000) throw new Error("O mapa veio incompleto.");
const mapa = new Map();
for (const { attributes: a, geometry: g } of trajetos) {
  if (g?.paths?.length !== 1) continue;
  if (!mapa.has(a.servico)) mapa.set(a.servico, []);
  const lista = mapa.get(a.servico);
  if (lista.some((x) => x.direcao === a.direcao)) continue;
  lista.push({ direcao: a.direcao, destino: a.destino.trim(), descricao: a.descricao.trim(), tipo: a.tipo_rota, linha: g.paths[0].map(([lon, lat]) => metros(lon, lat)) });
}
for (const l of mapa.values()) l.sort((a, b) => a.direcao.localeCompare(b.direcao));

/* ---------- GTFS ---------- */
const separar = (l) => (l.includes('"') ? [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2]) : l.split(","));
async function* csv(nome) {
  let campos;
  for await (const l of readline.createInterface({ input: fs.createReadStream(path.join(pasta, nome)), crlfDelay: Infinity })) {
    if (!l) continue;
    const c = separar(l.replace(/^\uFEFF/, ""));
    if (!campos) campos = c; else yield Object.fromEntries(campos.map((k, i) => [k, (c[i] ?? "").trim()]));
  }
}
const tudo = async (n) => { const v = []; for await (const x of csv(n)) v.push(x); return v; };
const segundos = (t) => t.split(":").reduce((s, n) => s * 60 + Number(n), 0);
const rotas = await tudo("routes.txt");
const formas = new Map();
for await (const s of csv("shapes.txt")) { if (!formas.has(s.shape_id)) formas.set(s.shape_id, []); formas.get(s.shape_id).push([Number(s.shape_pt_sequence), ...metros(Number(s.shape_pt_lon), Number(s.shape_pt_lat))]); }
for (const [k, v] of formas) formas.set(k, v.sort((a, b) => a[0] - b[0]).map((p) => p.slice(1)));
const uso = new Map();
for (const v of await tudo("trips.txt")) {
  const k = `${v.route_id}|${v.direction_id}`;
  if (!uso.has(k)) uso.set(k, new Map());
  uso.get(k).set(v.shape_id, [...(uso.get(k).get(v.shape_id) ?? []), v]);
}
const oficial = new Map([...uso].map(([k, g]) => { const v = [...g.values()].sort((a, b) => b.length - a.length)[0]; return [k, v.find((x) => x.service_id === "U_REG") ?? v[0]]; }));
const passagens = new Map([...oficial.values()].map((v) => [v.trip_id, []]));
for await (const h of csv("stop_times.txt")) passagens.get(h.trip_id)?.push(h);
for (const h of passagens.values()) h.sort((a, b) => a.stop_sequence - b.stop_sequence);

/* ---------- pontos ---------- */
const pontos = new Map();
for (const p of await tudo("stops.txt")) pontos.set(p.stop_id, { id: p.stop_id, nome: p.stop_name, xy: metros(Number(p.stop_lon), Number(p.stop_lat)) });
for (const { attributes: a } of pontosMapa) pontos.set(a.stop_id, { id: a.stop_id, nome: a.stop_name, xy: metros(a.stop_lon, a.stop_lat), tipos: a.route_type });
const listaPontos = [...pontos.values()];
const vizinhosDe = malha(listaPontos.map((p) => p.xy), 100);
// Por ponto: velocidade até o seguinte e direções em que as linhas do GTFS passam por ele.
const rapidez = new Map();
const direcoes = new Map();
const juntarEm = (m, k, v) => m.set(k, [...(m.get(k) ?? []), v]);
for (const h of passagens.values()) for (let i = 1; i < h.length; i++) {
  const [a, b] = [h[i - 1], h[i]];
  const [m, t] = [b.shape_dist_traveled - a.shape_dist_traveled, segundos(b.arrival_time) - segundos(a.arrival_time)];
  if (m > 50 && t > 0) juntarEm(rapidez, a.stop_id, Math.min(20, Math.max(1.5, m / t)));
}
const mediana = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
/** Posições (metros desde o início) em que o trajeto passa pelo ponto, com o ponto à direita. */
function passa(linha, s, p, raio) {
  const r = [];
  for (let i = 0; i < linha.length - 1; i++) {
    const [a, b] = [linha[i], linha[i + 1]];
    const [vx, vy, wx, wy] = [b[0] - a[0], b[1] - a[1], p[0] - a[0], p[1] - a[1]];
    const u = Math.min(1, Math.max(0, (vx * wx + vy * wy) / (vx * vx + vy * vy || 1)));
    const d = Math.hypot(wx - vx * u, wy - vy * u);
    if (d > raio) continue;
    const q = { d, s: s[i] + u * (s[i + 1] - s[i]), esquerda: vx * wy - vy * wx > 0 && d > 6, rumo: rumo(a, b) };
    const j = r.findIndex((x) => Math.abs(x.s - q.s) < 300);
    if (j < 0) r.push(q); else if (d < r[j].d) r[j] = q;
  }
  return r;
}
for (const v of oficial.values()) {
  const l = formas.get(v.shape_id);
  if (!l) continue;
  const s = acumular(l);
  for (const h of passagens.get(v.trip_id)) {
    const alvo = Number(h.shape_dist_traveled);
    const i = Math.min(l.length - 2, Math.max(0, s.findIndex((x) => x >= alvo) - 1));
    juntarEm(direcoes, h.stop_id, rumo(l[i], l[i + 1]));
  }
}
/** Pontos por onde o trajeto passa. Onde ele coincide com o antigo, valem só os pontos que a linha já usava. */
function pontosDo(linha, brt, antigo) {
  const s = acumular(linha);
  const vistos = new Set(densificar(linha, 40).flatMap((p) => vizinhosDe(p)));
  const velho = antigo && densificar(antigo.linha, 25);
  const perto = velho && malha(velho, LONGE);
  const r = [];
  for (const i of vistos) {
    const p = listaPontos[i];
    if (p.tipos && !p.tipos.includes(brt ? "702" : "00")) continue;
    if (brt && !p.tipos) continue;
    const conhecido = antigo?.pontos.has(p.id);
    if (velho && !conhecido && perto(p.xy).some((j) => dist(p.xy, velho[j]) < LONGE)) continue;
    const rumos = direcoes.get(p.id);
    for (const q of passa(linha, s, p.xy, conhecido || brt ? 60 : PERTO_DO_PONTO)) {
      if (!conhecido && !brt && (q.esquerda || (rumos && !rumos.some((x) => angulo(x, q.rumo) < 50)))) continue;
      if (conhecido && q.esquerda && q.d > 25) continue;
      r.push({ id: p.id, nome: p.nome, s: q.s, conhecido });
    }
  }
  r.sort((a, b) => a.s - b.s);
  // Pontos colados: fica o que a linha já usava, ou o primeiro.
  const f = [];
  for (const p of r) {
    const u = f.at(-1);
    if (u && p.s - u.s < 80) { if (p.conhecido && !u.conhecido) f[f.length - 1] = p; } else f.push(p);
  }
  return { s, lista: f };
}

/* ---------- montagem ---------- */
const limpar = (n) => n.replace(/^Ponto Final:?\s*(::)?\s*/, "").replace(/^BRS [\d,I ]+:\s*/, "").replace(/\s*::\s*(?:(Linhas?|Sentido):?)?/g, (_, p) => (p ? `, ${p.toLowerCase()}` : ", "));
function montar(t, antigo) {
  const { s, lista } = pontosDo(t.linha, t.tipo === "brt", antigo);
  if (lista.length < 2) return null;
  // As pontas do trajeto também servem de parada, para não cortar o começo nem o fim.
  if (lista[0].s > 250) lista.unshift({ nome: "Início do trajeto", s: 0 });
  if (s.at(-1) - lista.at(-1).s > 250) lista.push({ nome: `Fim do trajeto, ${t.destino === "Circular" ? "volta ao início" : t.destino}`, s: s.at(-1) });
  const em = (d) => { let i = 0; while (i < s.length - 2 && s[i + 1] < d) i++; const u = (d - s[i]) / (s[i + 1] - s[i] || 1); return [t.linha[i][0] + (t.linha[i + 1][0] - t.linha[i][0]) * u, t.linha[i][1] + (t.linha[i + 1][1] - t.linha[i][1]) * u]; };
  const nomes = lista.map((p) => limpar(p.nome));
  const total = {}; const vez = {};
  nomes.forEach((n) => { total[n] = (total[n] ?? 0) + 1; });
  const tracado = [em(lista[0].s)];
  const paradas = [];
  let tempo = 0;
  lista.forEach((p, i) => {
    if (i) {
      const a = lista[i - 1];
      const trecho = [em(a.s), ...t.linha.filter((_, k) => s[k] > a.s + 1 && s[k] < p.s - 1), em(p.s)];
      tracado.push(...simplificar(trecho, 5).slice(1));
      const v = rapidez.get(a.id);
      tempo += Math.max(1, (p.s - a.s) / (v ? mediana(v) : VELOCIDADE));
    }
    const n = nomes[i];
    if (total[n] > 1) vez[n] = (vez[n] ?? 0) + 1;
    paradas.push([total[n] > 1 ? `${n} (${vez[n]}ª parada)` : n, tracado.length - 1, Math.round(tempo)]);
  });
  for (let i = 1; i < paradas.length; i++) if (paradas[i][2] <= paradas[i - 1][2]) paradas[i][2] = paradas[i - 1][2] + 1;
  const circular = t.destino === "Circular" || dist(t.linha[0], t.linha.at(-1)) < 200;
  return { destino: circular && t.destino === "Circular" ? paradas.at(-1)[0] : t.destino, circular, tracado: tracado.map(graus), paradas };
}
const antigoDe = (id, d) => {
  const v = oficial.get(`${id}|${d}`);
  const linha = v && formas.get(v.shape_id);
  return linha && { linha, pontos: new Set(passagens.get(v.trip_id).map((h) => h.stop_id)) };
};

/** O mapa às vezes chama de 0 o sentido que o GTFS chama de 1. Vale o que começa mais perto. */
function pares(id, sentidos) {
  const v = { 0: antigoDe(id, "0"), 1: antigoDe(id, "1") };
  const m = (d, t) => (v[d] ? dist(v[d].linha[0], t.linha[0]) + dist(v[d].linha.at(-1), t.linha.at(-1)) : 0);
  const outro = (d) => (d === "0" ? "1" : "0");
  const trocado = v[0] && v[1] && sentidos.length === 2 && sentidos.reduce((s, t) => s + m(outro(t.direcao), t) - m(t.direcao, t), 0) < 0;
  if (trocado) sentidos.reverse(); // mantém a ordem dos sentidos que as viagens guardadas já usam
  return (d) => v[trocado ? outro(d) : d];
}

/* ---------- medição: refaz linhas que não mudaram sem olhar as paradas delas ---------- */
if (medir) {
  let [certos, achados, reais, n] = [0, 0, 0, 0]; const tempos = [];
  for (const r of rotas) for (const d of ["0", "1"]) {
    const v = oficial.get(`${r.route_id}|${d}`);
    const l = v && formas.get(v.shape_id);
    if (!l || r.route_type !== "700") continue;
    const h = passagens.get(v.trip_id);
    const e = new Set(pontosDo(l, false).lista.map((p) => p.id));
    const o = new Set(h.map((x) => x.stop_id));
    n++; certos += [...e].filter((x) => o.has(x)).length; achados += e.size; reais += o.size;
    const m = montar({ linha: l, destino: "x", tipo: "regular" }, null);
    if (m) tempos.push(m.paradas.at(-1)[2] / (segundos(h.at(-1).arrival_time) - segundos(h[0].arrival_time)));
  }
  tempos.sort((a, b) => a - b);
  console.log(`${n} sentidos: ${(100 * certos / achados).toFixed(1)}% dos pontos sugeridos são da linha; ${(100 * certos / reais).toFixed(1)}% dos pontos da linha foram achados; duração estimada/oficial: mediana ${tempos[tempos.length >> 1].toFixed(2)}, 10% a 90% de ${tempos[Math.floor(tempos.length * 0.1)].toFixed(2)} a ${tempos[Math.floor(tempos.length * 0.9)].toFixed(2)}`);
  process.exit(0);
}

/* ---------- comparação e escrita ---------- */
const novas = []; const mudadas = []; const semMapa = [];
const usados = new Set();
const gravar = [];
for (const r of rotas) {
  const servico = [r.route_short_name, r.route_desc].find((n) => n && mapa.has(n) && !TROCAS[n]?.antigo);
  if (!servico) { if (!Object.values(TROCAS).some((t) => t.antigo === r.route_id)) semMapa.push(r); continue; }
  usados.add(servico);
  const sentidos = mapa.get(servico);
  let diferenca = 0;
  const velho = pares(r.route_id, sentidos);
  for (const d of ["0", "1"]) {
    const a = velho(d); const b = sentidos.find((x) => x.direcao === d);
    if (a && b) diferenca += fora(b.linha, a.linha) + fora(a.linha, b.linha);
    else if (a || b) diferenca += MUDOU;
  }
  if (diferenca < MUDOU) continue;
  const lecd = r.route_short_name.startsWith("LECD") && r.route_desc;
  gravar.push({ servico, id: r.route_id, numero: lecd ? r.route_desc : r.route_short_name, outro: lecd ? r.route_short_name : r.route_desc, nomeAntigo: r.route_long_name, velho, antigo: r.route_id, sentidos });
  mudadas.push(`${servico} (${(diferenca / 1000).toFixed(1)} km)`);
}
for (const [servico, sentidos] of mapa) {
  if (usados.has(servico) || /^SEB?\d/.test(servico)) continue; // SE é linha de evento, para a Enseada de Botafogo
  const troca = TROCAS[servico] ?? {};
  const desc = sentidos[0].descricao;
  const lecd = servico.startsWith("LECD");
  const numero = troca.numero ?? (lecd && desc ? desc : servico);
  const outro = troca.outro ?? (lecd && numero !== servico ? servico : "");
  gravar.push({ servico, id: `MAPA${servico}`, numero, outro, antigo: troca.antigo, rotas: troca.rotas, sentidos });
  novas.push(servico);
}
fs.mkdirSync(saida, { recursive: true });
for (const n of fs.readdirSync(saida)) if (n.endsWith(".json") && JSON.parse(fs.readFileSync(path.join(saida, n), "utf8")).fonte === "mapa") fs.rmSync(path.join(saida, n));
for (const g of gravar) {
  const velho = g.velho ?? (g.antigo ? pares(g.antigo, g.sentidos) : () => null);
  const sentidos = g.sentidos.map((t) => montar(t, velho(t.direcao))).filter(Boolean);
  if (!sentidos.length) { console.warn(`${g.servico}: sem pontos no trajeto, ficou de fora`); continue; }
  const d = g.sentidos.map((t) => t.destino);
  const nome = NOMES[g.servico] ?? (d.length === 2 && !d.includes("Circular") ? `${d[1]} - ${d[0]}` : g.nomeAntigo ?? `Circular ${g.numero}`);
  fs.writeFileSync(path.join(saida, `${g.id}.json`), JSON.stringify({ id: g.id, numero: g.numero, nome, outro: g.outro, data: dataMapa, fonte: "mapa", ...(g.antigo && { substitui: [g.antigo] }), ...(g.rotas && { rotas: g.rotas }), sentidos }));
}
console.log(`Mapa de ${dataMapa}, GTFS de ${dataGtfs}. ${gravar.length} arquivos.`);
console.log(`Faltavam no GTFS (${novas.length}):`, novas.join(", "));
console.log(`Mudaram de trajeto (${mudadas.length}):`, mudadas.join(", "));
console.log(`No GTFS, mas fora do mapa (${semMapa.length}):`, semMapa.map((r) => r.route_short_name).join(", "));
