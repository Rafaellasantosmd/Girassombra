import test from "node:test";
import assert from "node:assert/strict";
import { hexParaHsv, hsvParaHex, lerHex, nomeDaCor } from "../docs/cores.js";

test("lê hex com e sem #, curto, com espaço e em maiúscula", () => {
  for (const t of ["#e49bb4", "e49bb4", " #E49BB4\n", "E49BB4;"]) assert.equal(lerHex(t), "#e49bb4");
  assert.equal(lerHex("#f0a"), "#ff00aa");
  for (const t of ["", "#", "e49bb", "#e49bb4ff", "g49bb4", "rosa", "228,155,180"]) assert.equal(lerHex(t), null);
});

test("ir e voltar de hex para HSV não muda a cor", () => {
  for (let n = 0; n < 0xffffff; n += 4099) { const c = `#${n.toString(16).padStart(6, "0")}`; assert.equal(hsvParaHex(hexParaHsv(c)), c); }
});

test("cinza e preto mantêm o matiz que estava", () => {
  assert.equal(hexParaHsv("#808080", { h: 210, s: 40 }).h, 210);
  assert.deepEqual(hexParaHsv("#000000", { h: 210, s: 40 }), { h: 210, s: 40, v: 0 });
});

test("dá nome às cores", () => {
  for (const [c, n] of [["#e49bb4", "rosa claro"], ["#ffffff", "branco"], ["#000000", "preto"], ["#1f6fe0", "azul"], ["#ffc91f", "amarelo"], ["#2f9e44", "verde"], ["#5a3212", "marrom escuro"]]) assert.equal(nomeDaCor(c), n);
});
