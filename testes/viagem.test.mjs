import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calcularViagem, distancia } from "../docs/calculo.js";
import { abrirSentido, desembarques, lugarDaParada, paradaMaisPerto, paradasDaViagem, pontosDaLinha, pontosEmReta, viagemDeVolta } from "../docs/dados.js";
import { ladosDoDia, mudaQuando, naOutraEpoca, noRio } from "../docs/horarios.js";
import { escreverLink, lerCaminho, lerLink, linkDoCaminho, selo, viagemDoCaminho } from "../docs/link.js";

const RIO = { lat: -22.9, lon: -43.3 }, NORTE = { lat: -22.8, lon: -43.3 };
const pasta = new URL("../docs/dados/linha/", import.meta.url);
const ler = (arquivo) => JSON.parse(fs.readFileSync(new URL(arquivo, pasta), "utf8")).map(abrirSentido);

test("a tabela do dia vira de lado depois do meio-dia e dá o mesmo que o cálculo", () => {
  const p = pontosEmReta(RIO, NORTE), dia = ladosDoDia(p, "2026-06-21");
  assert.equal(dia.length, 14);
  assert.equal(dia.find((h) => h.hora === "08:00").lado, "esquerdo");
  assert.equal(dia.find((h) => h.hora === "16:00").lado, "direito");
  for (const h of dia) assert.equal(h.lado, calcularViagem(p, noRio(`2026-06-21T${h.hora}`)).lado);
});

test("diz quando a resposta muda, e null se não muda até a noite", () => {
  const p = pontosEmReta(RIO, NORTE), m = mudaQuando(p, "2026-06-21T08:00", "esquerdo");
  assert.ok(m && m.hora > "08:00" && m.hora < "13:00");
  assert.equal(calcularViagem(p, noRio(`2026-06-21T${m.hora}`)).lado, m.lado);
  assert.equal(mudaQuando(p, "2026-06-21T21:07", "sem-sol"), null);
});

test("a outra época só aparece quando o lado muda", () => {
  const leste = pontosEmReta(RIO, { lat: -22.9, lon: -43.2 });
  const r = calcularViagem(leste, noRio("2026-12-21T11:00")).lado, o = naOutraEpoca(leste, "2026-12-21T11:00", r);
  assert.deepEqual(o, { mes: "junho", lado: "direito" });
  assert.equal(naOutraEpoca(pontosEmReta(RIO, NORTE), "2026-12-21T08:00", "esquerdo"), null);
});

test("o link vai e volta igual, e link estragado é recusado", () => {
  const linha = { modo: "linha", linha: "O0636AAA0A", sentido: 1, embarque: "3", desembarque: "20" };
  const l = lerLink(escreverLink(linha, "2026-12-30T08:00", ["A", "B"]));
  assert.deepEqual(l, { viagem: linha, quando: "2026-12-30T08:00", selo: selo(["A", "B"]) });
  const reta = { modo: "reta", origem: ["Méier", ""], destino: ["Praça & Rua #1", "Centro"] };
  assert.deepEqual(lerLink(escreverLink(reta, "2026-12-30T08:00")).viagem, reta);
  for (const x of ["", "#viagens", "#linha=../x~0~1~2&quando=2026-12-30T08:00", "#linha=A~0~1&quando=2026-12-30T08:00", "#linha=A~0~1~2&quando=ontem", "#de=A&quando=2026-12-30T08:00"]) assert.equal(lerLink(x), null, x);
});

test("em todas as linhas, a volta é possível e termina perto da origem", () => {
  let com = 0, total = 0;
  for (const arquivo of fs.readdirSync(pasta)) {
    const sentidos = ler(arquivo);
    sentidos.forEach((s, k) => {
      const de = Math.floor(s.paradas.length * 0.2), ate = Math.floor(s.paradas.length * 0.7);
      if (ate <= de) return;
      total++;
      const v = viagemDeVolta(sentidos, k, de, ate);
      if (!v) return;
      com++;
      const w = sentidos[v.sentido];
      assert.ok(desembarques(w, v.de).includes(v.ate), arquivo);
      assert.ok(distancia(lugarDaParada(w, v.ate), lugarDaParada(s, de)) <= 600, arquivo);
      assert.ok(calcularViagem(pontosDaLinha(w, v.de, v.ate), noRio("2026-12-21T08:00")).lado);
    });
  }
  assert.ok(com / total > 0.5, `só ${com} de ${total} têm volta`);
});

test("paradas da viagem acompanham o tempo do trajeto, também em linha circular", () => {
  const [s] = ler("O0513AAA0A.json");
  for (const [de, ate] of [[2, 9], [18, 3]]) {
    const p = pontosDaLinha(s, de, ate), q = paradasDaViagem(s, de, ate);
    assert.equal(q[0].t, 0);
    assert.ok(Math.abs(q.at(-1).t - (p.at(-1).t - p[0].t)) < 1);
  }
  assert.equal(paradaMaisPerto(s, [2, 5, 9], lugarDaParada(s, 5)).i, 5);
});

test("a busca por endereço guardada abre igual, em outra hora", () => {
  const de = { nome: "Rua do Catete 202", bairro: "Catete", lat: -22.926123456, lon: -43.176654321, achado: true }, para = { nome: "Maracanã", bairro: "", lat: -22.91, lon: -43.23 };
  const v = JSON.parse(JSON.stringify(viagemDoCaminho(de, para))), lido = lerCaminho(linkDoCaminho(v, "2026-12-30T08:00"));
  assert.deepEqual([lido.de.nome, lido.de.bairro, lido.de.lat, lido.para.nome, lido.local], ["Rua do Catete 202", "Catete", -22.92612, "Maracanã", "2026-12-30T08:00"]);
  assert.deepEqual(viagemDoCaminho(lido.de, lido.para), v, "reaberta, continua sendo a mesma viagem guardada");
  assert.equal(lerCaminho(linkDoCaminho({ modo: "caminho", sai: "x", chega: "y" }, "2026-12-30T08:00")), null);
});
