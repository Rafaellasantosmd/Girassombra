// Busca "de tal até tal": leitura das respostas da Transitous, encaixe das paradas, endereço da página e texto do sol.
import test from "node:test";
import assert from "node:assert/strict";
import { abrirPolilinha, comTempo, encaixar, lerAchados, lerCaminhos, menosSol, soParecidos } from "../docs/rotas.js";
import fs from "node:fs";
import { acharLinha } from "../docs/dados.js";
import { descreverSol, temSolNoCeu } from "../docs/ceu.js";
import { escreverCaminho, lerCaminho, lerLink } from "../docs/link.js";

/** Compacta como o serviço faz, para montar respostas de mentira. */
function compactar(pontos, casas = 6) {
  let [saida, a, b] = ["", 0, 0];
  const por = (n) => { let v = n < 0 ? -n * 2 - 1 : n * 2; while (v >= 32) { saida += String.fromCharCode((v % 32 | 32) + 63); v = Math.floor(v / 32); } saida += String.fromCharCode(v + 63); };
  for (const p of pontos) { const [x, y] = [Math.round(p.lat * 10 ** casas), Math.round(p.lon * 10 ** casas)]; por(x - a); por(y - b); [a, b] = [x, y]; }
  return saida;
}
const reta = (n, deLat, deLon, dLat, dLon) => Array.from({ length: n }, (_, i) => ({ lat: deLat + dLat * i, lon: deLon + dLon * i }));
const geo = (pontos) => ({ points: compactar(pontos), precision: 6 });
const parada = (name, p) => ({ name, ...p });
const onibus = (numero, inicio, fim, pontos, mais = {}) => ({ mode: "BUS", routeType: 3, routeShortName: numero, routeId: `br-rio-de-janeiro_${numero}`, headsign: "Centro", startTime: inicio, endTime: fim, from: parada("BRS 1,2: A", pontos[0]), to: parada("B", pontos.at(-1)), intermediateStops: [], legGeometry: geo(pontos), ...mais });
const pe = (min) => ({ mode: "WALK", duration: min * 60, legGeometry: geo([]) });
const viagem = (inicio, fim, ...legs) => ({ startTime: inicio, endTime: fim, legs });

test("a geometria compactada abre no exemplo da documentação e com 6 casas", () => {
  assert.deepEqual(abrirPolilinha("_p~iF~ps|U_ulLnnqC_mqNvxq`@", 5), [{ lat: 38.5, lon: -120.2 }, { lat: 40.7, lon: -120.95 }, { lat: 43.252, lon: -126.453 }]);
  const p = [{ lat: -22.9261, lon: -43.1766 }, { lat: -22.924412, lon: -43.232501 }];
  assert.deepEqual(abrirPolilinha(compactar(p), 6), p);
  assert.deepEqual(abrirPolilinha("", 6), []);
});

test("em rua de ida e volta, as paradas se encaixam na ordem", () => {
  const ida = reta(11, -22.9, -43.2, 0, 0.001), tracado = [...ida, ...[...ida].reverse()];
  const v = encaixar(tracado, [ida[2], ida[9], ida[2]]);
  assert.equal(v[0], 2);
  assert.ok(v[1] === 9 || v[1] === 12);
  assert.equal(v[2], 19);
});

test("o tempo só cresce, começa em zero e termina na chegada", () => {
  const t = reta(21, -22.9, -43.2, 0, 0.001);
  const p = comTempo(t, [{ ...t[2], t: 0 }, { ...t[5], t: 60 }, { ...t[6], t: 60 }, { ...t[18], t: 600 }]);
  assert.equal(p[0].t, 0);
  assert.equal(p.at(-1).t, 600);
  assert.ok(p.every((x, i) => !i || x.t >= p[i - 1].t));
  assert.equal(p.length, 17);
});

test("de manhã, indo para o norte, o sol do leste bate na direita e a pessoa senta na esquerda", () => {
  const norte = reta(20, -22.95, -43.2, 0.002, 0);
  const [c] = lerCaminhos({ itineraries: [viagem("2026-12-30T10:55:00Z", "2026-12-30T11:35:00Z", pe(5), onibus("409", "2026-12-30T11:00:00Z", "2026-12-30T11:30:00Z", norte), pe(5))] });
  assert.equal(c.minutos, 40);
  assert.equal(c.andando, 10);
  assert.equal(c.trocas, 0);
  const p = c.pernas[1];
  assert.equal(p.rota, "409");
  assert.equal(p.de.nome, "A");
  assert.equal(p.sol.lado, "esquerdo");
});

test("caminhos repetidos somem, menos troca vem antes, e trem não ganha lado inventado", () => {
  const n = reta(10, -22.95, -43.2, 0.002, 0), [a, b, d] = ["2026-12-30T11:00:00Z", "2026-12-30T11:20:00Z", "2026-12-30T11:22:00Z"];
  const l = lerCaminhos({ itineraries: [
    viagem(a, b, onibus("1", a, b, n), onibus("2", a, b, n)), viagem(a, d, onibus("3", a, d, n)), viagem(a, "2026-12-30T11:50:00Z", onibus("3", a, d, n)),
    viagem(a, "2026-12-30T11:40:00Z", onibus("T", a, d, n, { mode: "RAIL" })), viagem(a, b, pe(20)),
  ] });
  assert.deepEqual(l.map((c) => c.pernas.map((p) => p.numero).join(">")), ["3", "1>2", "T"]);
  assert.equal(l[0].chegada.toISOString(), "2026-12-30T11:22:00.000Z");
  assert.equal(l[2].pernas[0].sol, null);
  assert.equal(menosSol(l), null, "sem saber o sol de um, não compara");
  assert.deepEqual(lerCaminhos({}), []);
});

test("menos sol só é destaque com diferença de 3 minutos", () => {
  const c = (solMinutos) => ({ solMinutos, pernas: [] });
  const [a, b, d] = [c(10), c(8), c(4)];
  assert.equal(menosSol([a, b]), null);
  assert.equal(menosSol([a, b, d]), d);
  assert.equal(menosSol([a]), null);
});

test("endereço: só o município do Rio, sem repetir e sem rua que não tem a ver", () => {
  const areas = (cidade, bairro) => [{ name: cidade, adminLevel: 8 }, { name: bairro, adminLevel: 10 }];
  const l = lerAchados([
    { name: "Rua do Catete 202,  -", lat: -22.926, lon: -43.177, areas: areas("Rio de Janeiro", "Catete") }, { name: "Rua do Catete 202", lat: -22.9261, lon: -43.177, areas: areas("Rio de Janeiro", "Catete") },
    { name: "Rua do Catete", lat: -22.9, lon: -43, areas: areas("Niterói", "Icaraí") }, { name: "Rua dos Abacates", lat: -22.98, lon: -43.29, areas: areas("Rio de Janeiro", "Itanhangá") },
    { name: "Largo do Catête", lat: -22.93, lon: -43.17, areas: areas("Rio de Janeiro", "Flamengo") },
  ]);
  assert.deepEqual(l.map((a) => a.nome), ["Rua do Catete 202", "Rua dos Abacates", "Largo do Catête"]);
  assert.deepEqual(soParecidos("rua do catete 202", l).map((a) => a.nome), ["Rua do Catete 202", "Largo do Catête"]);
  assert.equal(soParecidos("rua do katete", l).length, 3, "erro de digitação não esvazia a lista");
});

test("o endereço da busca vai e volta, e o estragado ou fora do Rio é recusado", () => {
  const de = { nome: "Praça A~B & C", bairro: "Centro", lat: -22.9, lon: -43.2 }, para = { nome: "Rua 1", bairro: "", lat: -22.95, lon: -43.3 };
  const h = escreverCaminho(de, para, "2026-12-30T08:00"), l = lerCaminho(h);
  assert.deepEqual(l, { de: { ...de, nome: "Praça A B & C" }, para, local: "2026-12-30T08:00" });
  assert.equal(lerLink(h), null, "não se confunde com link de viagem");
  for (const ruim of ["", "#", h.replace("2026-12-30", "2026-13-90"), escreverCaminho({ ...de, lat: -23.5 }, para, "2026-12-30T08:00"), h.replace("sai=", "x=")]) assert.equal(lerCaminho(ruim), null);
});

test("o texto do sol acompanha a direção e a altura", () => {
  assert.equal(descreverSol({ altura: 10, direcao: 91 }, "06:00"), "Às 06:00 o sol vem do leste, baixo no céu.");
  assert.match(descreverSol({ altura: 40, direcao: 350 }, "01:10"), /^À 01:10 o sol vem do norte/);
  assert.match(descreverSol({ altura: 88, direcao: 10 }, "12:00"), /quase a pino/);
  assert.match(descreverSol({ altura: -5, direcao: 100 }, "05:00"), /ainda não nasceu/);
  assert.match(descreverSol({ altura: -5, direcao: 250 }, "19:00"), /já se pôs/);
  assert.equal(temSolNoCeu({ altura: -0.5, direcao: 90 }), true);
});

test("código ou número antigo da busca acha a linha atual", () => {
  const { linhas } = JSON.parse(fs.readFileSync(new URL("../docs/dados/linhas.json", import.meta.url), "utf8"));
  const lista = linhas.map(([id, numero, , outro, , fonte = "", rotas = []]) => ({ id, numero, outro, fonte, rotas }));
  const casos = { "O0433AAA0A LECD150": "453", "O0439AAA0A LECD154": "459", "O0222AAA0A LECD155": "212", "O0463AAA0A LECD153": "454", "O0391AAA0A 391": "391", "O0498AAV0A LECD152": "498", "O0826AAA0A 826": "826", "O0856AAA0A LECD156": "856", "O0552AAN0A SN552": "SN552", "O0921AAA0A 921": "921" };
  for (const [caso, numero] of Object.entries(casos)) assert.equal(acharLinha(lista, ...caso.split(" "))?.numero, numero, caso);
  assert.equal(acharLinha(lista, "O9999AAA0A", ""), undefined);
});
