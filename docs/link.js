// @ts-check
// Viagem escrita no endereço da página, para compartilhar. Quem abre vê a resposta pronta.

/** @typedef {{modo:"linha", linha:string, sentido:number, embarque:string, desembarque:string}|{modo:"reta", origem:[string,string], destino:[string,string]}} Viagem */

/** Confere se os pontos ainda são os mesmos, porque os dados mudam toda semana. @param {string[]} nomes */
export function selo(nomes) {
  let h = 5381;
  for (const c of nomes.join("|")) h = (h * 33 + (c.codePointAt(0) ?? 0)) >>> 0;
  return h.toString(36).slice(-4);
}

/** @param {Viagem} v @param {string} quando "2026-12-30T08:00" @param {string[]} [nomes] pontos de embarque e desembarque */
export function escreverLink(v, quando, nomes = []) {
  const p = new URLSearchParams();
  if (v.modo === "linha") p.set("linha", [v.linha, v.sentido, v.embarque, v.desembarque, selo(nomes)].join("~"));
  else { p.set("de", v.origem.join("~")); p.set("para", v.destino.join("~")); }
  p.set("quando", quando);
  return `#${p}`;
}

/** @param {string} texto parte do endereço depois do # @returns {{viagem:Viagem, quando:string, selo:string}|null} null se não for uma viagem */
export function lerLink(texto) {
  const p = new URLSearchParams(texto.replace(/^#/, ""));
  const quando = p.get("quando") ?? "";
  if (!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(quando) || Number.isNaN(Date.parse(quando))) return null;
  const linha = p.get("linha")?.split("~");
  if (linha) {
    const [id, sentido, embarque, desembarque, s = ""] = linha;
    if (!/^[\w-]{1,40}$/.test(id) || ![sentido, embarque, desembarque].every((n) => /^\d{1,3}$/.test(n ?? ""))) return null;
    return { quando, selo: s, viagem: { modo: "linha", linha: id, sentido: Number(sentido), embarque: String(Number(embarque)), desembarque: String(Number(desembarque)) } };
  }
  const [de, para] = [p.get("de"), p.get("para")].map((t) => /** @type {[string,string]|null} */ (t ? [t.split("~")[0], t.split("~")[1] ?? ""] : null));
  return de && para ? { quando, selo: "", viagem: { modo: "reta", origem: de, destino: para } } : null;
}
