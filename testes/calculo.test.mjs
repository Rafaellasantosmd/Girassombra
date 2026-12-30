import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { posicaoDoSol, motivoSemSol, rumo, ladoDoSol, calcularViagem } from "../docs/calculo.js";
import { abrirSentido, desembarques, pontosDaLinha, pontosEmReta } from "../docs/dados.js";

const RIO = { lat: -22.9, lon: -43.3 };
const perto = (a, b, margem) => assert.ok(Math.abs(a - b) <= margem, `${a} longe de ${b}`);
const manha = new Date("2026-12-21T08:00:00-03:00");
const ler = (id) => JSON.parse(fs.readFileSync(new URL(`../docs/dados/linha/${id}.json`, import.meta.url), "utf8")).map(abrirSentido);

test("posição do sol no Rio bate com os valores de referência", () => {
  for (const [quando, altura, direcao] of [
    ["2026-12-21T08:00:00-03:00", 37, 103], ["2026-12-21T16:00:00-03:00", 33, 256],
    ["2026-06-21T08:00:00-03:00", 16, 55], ["2026-06-21T12:00:00-03:00", 44, 358],
  ]) {
    const s = posicaoDoSol(new Date(quando), RIO.lat, RIO.lon);
    perto(s.altura, altura, 1);
    perto(s.direcao, direcao, 1);
  }
});

test("rumo nos quatro pontos cardeais", () => {
  for (const [lat, lon, r] of [[0.1, 0, 0], [0, 0.1, 90], [-0.1, 0, 180], [0, -0.1, 270]]) perto(rumo({ lat: 0, lon: 0 }, { lat, lon }), r, 0.01);
});

test("às 8h de dezembro, indo para o norte o sol bate na direita e para o sul, na esquerda", () => {
  const s = posicaoDoSol(manha, RIO.lat, RIO.lon);
  assert.equal(ladoDoSol(0, s), "direito");
  assert.equal(ladoDoSol(180, s), "esquerdo");
  assert.equal(ladoDoSol(103, s), "nenhum");
});

test("recomenda o lado oposto ao do sol, e inverter a viagem inverte o lado", () => {
  const norte = { lat: -22.8, lon: -43.3 };
  assert.equal(calcularViagem(pontosEmReta(RIO, norte), manha).lado, "esquerdo");
  assert.equal(calcularViagem(pontosEmReta(norte, RIO), manha).lado, "direito");
});

test("à noite não há sol em nenhum lado", () => {
  const r = calcularViagem(pontosEmReta(RIO, { lat: -22.8, lon: -43.3 }), new Date("2026-12-21T22:00:00-03:00"));
  assert.equal(r.lado, "sem-sol");
  assert.deepEqual(r.sol, { esquerdo: 0, direito: 0 });
});

test("ida e volta em partes iguais dá tanto faz", () => {
  const p = [{ ...RIO, t: 0 }, { lat: -22.85, lon: -43.3, t: 600 }, { ...RIO, t: 1200 }];
  assert.equal(calcularViagem(p, manha).lado, "tanto-faz");
});

test("entrada inválida dá erro claro", () => {
  assert.throws(() => calcularViagem([], manha), RangeError);
  assert.throws(() => calcularViagem(pontosEmReta(RIO, { lat: -22.8, lon: -43.3 }), new Date("x")), RangeError);
});

test("linha circular: usa a ordem das paradas e pode passar pelo ponto final", () => {
  const [s] = ler("O0513AAA0A");
  assert.equal(s.circular, true);
  const n = s.paradas.length;
  const direto = pontosDaLinha(s, 18, 22);
  perto(direto.at(-1).t - direto[0].t, s.paradas[22].t - s.paradas[18].t, 1);
  assert.ok(desembarques(s, 18).includes(3));
  const volta = pontosDaLinha(s, 18, 3);
  perto(volta.at(-1).t - volta[0].t, s.paradas[n - 1].t - s.paradas[18].t + s.paradas[3].t, 1);
  for (const p of [direto, volta]) for (let i = 1; i < p.length; i++) assert.ok(p[i].t >= p[i - 1].t);
});

test("todas as linhas publicadas calculam sem erro, de ponta a ponta", () => {
  const { linhas } = JSON.parse(fs.readFileSync(new URL("../docs/dados/linhas.json", import.meta.url), "utf8"));
  for (const [id, numero] of linhas) for (const s of ler(id)) {
    const r = calcularViagem(pontosDaLinha(s, 0, s.paradas.length - 1), manha);
    assert.ok(r.sol.esquerdo + r.sol.direito <= 1.0001, numero);
    perto(r.trechos.reduce((x, t) => x + t.fracao, 0), 1, 0.001);
  }
});

test("o sol fica a menos de 0,05 grau do calculado pela NASA (Horizons, ponto -22,9 -43,2)", () => {
  for (const [quando, direcao, altura] of [
    ["2026-12-30T11:00Z", 102.6729, 36.2638], ["2026-12-30T19:00Z", 256.7881, 34.1712],
    ["2027-03-20T12:00Z", 68.9508, 40.643], ["2027-06-21T18:00Z", 312.7148, 25.382],
  ]) {
    const s = posicaoDoSol(new Date(quando), -22.9, -43.2);
    perto(s.direcao, direcao, 0.05);
    perto(s.altura, altura, 0.05);
  }
});

test("sem sol, diz só o motivo que vale", () => {
  const sol = (hora, min = 0) => posicaoDoSol(new Date(Date.parse(`2026-12-30T${hora}:00-03:00`) + min * 6e4), RIO.lat, RIO.lon);
  for (const [hora, motivo] of [["03:00", "antes"], ["21:00", "depois"], ["05:15", "baixo"], ["18:35", "baixo"]]) assert.equal(motivoSemSol(sol(hora), sol(hora, 5)), motivo, hora);
});
