// Versão do site para sw.js, tirada do conteúdo dos arquivos que ele guarda. node scripts/versao.mjs grava.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DOCS = path.join(import.meta.dirname, "../docs"), SW = path.join(DOCS, "sw.js");
export const lerSW = () => fs.readFileSync(SW, "utf8");
export const arquivosDoSite = () => [...lerSW().match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => (m[1] === "./" ? "index.html" : m[1]));
export function calcularVersao() {
  const h = crypto.createHash("sha256");
  // Fim de linha e a própria versão não contam, para dar o mesmo em qualquer computador.
  h.update(lerSW().replace(/const VERSAO = ".*";/, "").replaceAll("\r\n", "\n"));
  // Os mascotes fora de ARQUIVOS também contam: ficam no mesmo cache e precisam ser trocados quando o desenho muda.
  const mascotes = fs.readdirSync(path.join(DOCS, "mascotes"), { recursive: true }).map((a) => `mascotes/${a.replaceAll("\\", "/")}`).filter((a) => a.endsWith(".svg")).sort();
  for (const a of [...arquivosDoSite(), ...mascotes]) {
    const dados = fs.readFileSync(path.join(DOCS, a));
    h.update(a).update(a.endsWith(".png") ? dados : dados.toString("utf8").replaceAll("\r\n", "\n"));
  }
  return h.digest("hex").slice(0, 10);
}
if (process.argv[1] === import.meta.filename) {
  fs.writeFileSync(SW, lerSW().replace(/const VERSAO = ".*";/, `const VERSAO = "${calcularVersao()}";`));
  console.log(`Versão ${calcularVersao()}`);
}
