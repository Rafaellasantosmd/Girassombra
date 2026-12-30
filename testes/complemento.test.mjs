import test from "node:test";
import assert from "node:assert/strict";
import { conferir, juntar } from "../scripts/complemento.mjs";
import { abrirSentido, pontosDaLinha } from "../docs/dados.js";
import { calcularViagem } from "../docs/calculo.js";

const linha = (mais = {}) => ({
  id: "GPS999", numero: "999", nome: "A - B", data: "2026-12-30",
  sentidos: [{ destino: "B", tracado: [[-22.9, -43.3], [-22.89, -43.3], [-22.88, -43.3]], paradas: [["A", 0, 0], ["B", 2, 600]] }], ...mais,
});

test("linha complementar válida funciona no cálculo do site", () => {
  const c = conferir(linha());
  assert.deepEqual(c.linha, ["GPS999", "999", "A - B", "", "2026-12-30"]);
  const s = abrirSentido(c.sentidos[0]);
  assert.equal(s.tracado[2].lat, -22.88);
  assert.equal(calcularViagem(pontosDaLinha(s, 0, 1), new Date("2026-12-21T08:00:00-03:00")).lado, "esquerdo");
});

test("linha complementar com erro é recusada com o motivo", () => {
  const s = linha().sentidos[0];
  assert.throws(() => conferir(linha({ id: "../x" })), /id/);
  assert.throws(() => conferir(linha({ data: "ontem" })), /data/);
  assert.throws(() => conferir(linha({ sentidos: [{ ...s, paradas: [["A", 2, 0], ["B", 0, 600]] }] })), /fora de ordem/);
  assert.throws(() => conferir(linha({ sentidos: [{ ...s, tracado: [[-22.9, -43.3], [-22.8, -43.3], [-22.88, -43.3]] }] })), /salto/);
});

test("a linha oficial vale mais que a complementar de mesmo número", () => {
  const c = conferir(linha());
  assert.equal(juntar([["O1", "999", "A - B", ""]], [c]).aceitos.length, 0);
  assert.equal(juntar([["O1", "100", "A - B", "999"]], [c]).aceitos.length, 0);
  assert.equal(juntar([["O1", "100", "A - B", ""]], [c]).aceitos.length, 1);
});

test("linha do mapa oficial substitui a do GTFS só enquanto for mais nova", () => {
  const c = conferir(linha({ id: "O1", fonte: "mapa", substitui: ["O1"] }));
  const velha = [["O1", "999", "A - B", ""], ["O2", "100", "C - D", ""]];
  const antes = juntar(velha, [c], "2026-06-03");
  assert.deepEqual([antes.oficiais.map((l) => l[0]), antes.aceitos.length], [["O2"], 1]);
  const depois = juntar(velha, [c], "2027-01-10");
  assert.deepEqual([depois.oficiais.length, depois.aceitos.length], [2, 0]);
  assert.throws(() => conferir(linha({ substitui: ["O1"] })), /mapa/);
});
