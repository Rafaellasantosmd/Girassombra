import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { arquivosDoSite, calcularVersao, lerSW } from "../scripts/versao.mjs";

const docs = new URL("../docs/", import.meta.url);

test("sw.js guarda todos os arquivos do site", () => {
  const lista = arquivosDoSite();
  for (const a of lista) assert.ok(fs.existsSync(new URL(a, docs)), `${a} não existe`);
  for (const a of fs.readdirSync(docs).filter((a) => /\.(js|css|html)$/.test(a) && a !== "sw.js")) assert.ok(lista.includes(a), `${a} falta em ARQUIVOS, no sw.js`);
});

test("a versão do sw.js acompanha os arquivos", () => {
  assert.equal(lerSW().match(/const VERSAO = "(.*)";/)[1], calcularVersao(), "Rode npm run versao e envie o sw.js junto. Sem isso, quem já usa o site não recebe a mudança.");
});
