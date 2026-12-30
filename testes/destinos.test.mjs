import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { conferirDestinos } from "../scripts/destinos.mjs";

const s = (destino, inicio, fim, circular = false) => ({ destino, circular, inicio: { nome: inicio[0], bairro: inicio[1] }, fim: { nome: fim[0], bairro: fim[1] } });
const ribeira = ["Terminal da Ribeira, Plataforma C", "Ribeira"], eisa = ["EISA", "Bancários"];

test("destinos trocados nos dois sentidos são achados, e os certos ficam como estão", () => {
  assert.equal(conferirDestinos([s("Ribeira", ribeira, eisa), s("Bancários", eisa, ribeira)]), "trocado");
  assert.equal(conferirDestinos([s("Ribeira", eisa, ribeira), s("Bancarios", ribeira, eisa)]), "certo");
});

test("ponto que cita o destino da linha não engana", () => {
  const praca = ["Praça Seca, linhas para o Castelo", "Praça Seca"], castelo = ["Castelo, Linha 306", "Centro"];
  assert.equal(conferirDestinos([s("Castelo", praca, castelo), s("Praça Seca", castelo, praca)]), "certo");
});

test("na dúvida só avisa: um sentido só, ou metade ao contrário", () => {
  assert.equal(conferirDestinos([s("Ribeira", ribeira, eisa)]), "duvida");
  assert.equal(conferirDestinos([s("Ribeira", ribeira, eisa), s("Cacuia", eisa, ribeira)]), "duvida");
});

test("circular e destino que não bate com nada não são mexidos", () => {
  assert.equal(conferirDestinos([s("Ribeira", ribeira, eisa, true)]), "certo");
  assert.equal(conferirDestinos([s("Cocotá", ribeira, eisa), s("Cacuia", eisa, ribeira)]), "certo");
});

test("na 921 publicada, quem vai para Ribeira desce na Ribeira", () => {
  const dados = JSON.parse(fs.readFileSync(new URL("../docs/dados/linha/O0921AAA0A.json", import.meta.url), "utf8"));
  const para = dados.find((x) => x.destino === "Ribeira");
  assert.match(para.paradas.at(-1)[0], /Ribeira/);
});
