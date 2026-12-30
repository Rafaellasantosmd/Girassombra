import test from "node:test";
import assert from "node:assert/strict";

// relato.js e base.js só tocam na tela dentro das funções, menos por estas consultas ao abrir.
globalThis.matchMedia ??= () => ({ matches: false });
globalThis.document ??= { documentElement: { hasAttribute: () => false } };
const { enderecoDoRelato } = await import("../docs/relato.js");
const { buscarCaminhos, buscarEndereco, Cheio } = await import("../docs/rotas.js");

test("o aviso leva os dados da viagem ao formulário, ou ao GitHub enquanto ele não existe", () => {
  const f = { endereco: "https://docs.google.com/forms/d/e/x/viewform", campo: "entry.1" }, viagem = "Linha 485\nSaída: 30/12/2026 às 08:00";
  assert.equal(new URL(enderecoDoRelato(viagem, f)).searchParams.get("entry.1"), viagem);
  assert.equal(enderecoDoRelato("", f), f.endereco);
  const g = new URL(enderecoDoRelato(viagem, { endereco: "", campo: "" }));
  assert.equal(g.hostname, "github.com");
  assert.ok(g.searchParams.get("body").startsWith(viagem));
});

test("com a Transitous cheia, avisa e para de pedir por um minuto", async (t) => {
  let pedidos = 0, agora = Date.parse("2026-12-30T12:00Z");
  t.mock.method(Date, "now", () => agora);
  t.mock.method(globalThis, "fetch", async () => { pedidos++; return pedidos === 1 ? new Response("", { status: 429 }) : Response.json({ itineraries: [] }); });
  const [a, b] = [{ lat: -22.92, lon: -43.17 }, { lat: -22.97, lon: -43.18 }], buscar = () => buscarCaminhos(a, b, new Date(agora));
  await assert.rejects(buscar(), Cheio);
  await assert.rejects(buscar(), Cheio);
  await assert.rejects(buscarEndereco("catete"), Cheio);
  assert.equal(pedidos, 1);
  agora += 61000;
  assert.deepEqual(await buscar(), []);
  assert.equal(pedidos, 2);
});
