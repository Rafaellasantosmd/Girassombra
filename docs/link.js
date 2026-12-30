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

/** Marca, só no endereço de quem consultou, que a hora era "agora". Ao recarregar, a conta é refeita. @param {string} endereco @param {boolean} [agora] */
export const comAgora = (endereco, agora) => (agora && endereco.includes("quando=") ? `${endereco}&agora=1` : endereco);
/** Para compartilhar: quem recebe vê a hora de quem mandou. @param {string} endereco */
export const semAgora = (endereco) => endereco.replace("&agora=1", "");
/** @param {string} endereco */
export const ehAgora = (endereco) => endereco.includes("&agora=1");

const ehQuando = (/** @type {string} */ q) => /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(q) && !Number.isNaN(Date.parse(q));

/** @typedef {{nome:string, bairro:string, lat:number, lon:number}} Lugar */
/** Busca "de tal até tal" escrita no endereço. @param {Lugar} de @param {Lugar} para @param {string} quando */
export function escreverCaminho(de, para, quando) {
  const lugar = (/** @type {Lugar} */ l) => [l.lat.toFixed(5), l.lon.toFixed(5), l.nome.replaceAll("~", " "), l.bairro].join("~");
  return `#${new URLSearchParams({ sai: lugar(de), chega: lugar(para), quando })}`;
}
/** Busca guardada: os mesmos textos do endereço, sem a hora. @param {Lugar} de @param {Lugar} para */
export function viagemDoCaminho(de, para) {
  const p = new URLSearchParams(escreverCaminho(de, para, "").slice(1));
  return { modo: "caminho", sai: p.get("sai") ?? "", chega: p.get("chega") ?? "" };
}
/** @param {{sai:string, chega:string}} v @param {string} quando */
export const linkDoCaminho = ({ sai, chega }, quando) => `#${new URLSearchParams({ sai, chega, quando })}`;

/** @param {{lat:unknown, lon:unknown}} l */
export const noRioDeJaneiro = ({ lat, lon }) => typeof lat === "number" && typeof lon === "number" && lat > -23.2 && lat < -22.6 && lon > -43.9 && lon < -43;

/** @param {string} texto @returns {{de:Lugar, para:Lugar, local:string}|null} null se não for uma busca de caminho no Rio */
export function lerCaminho(texto) {
  const p = new URLSearchParams(texto.replace(/^#/, "")), local = p.get("quando") ?? "";
  const [de, para] = ["sai", "chega"].map((k) => {
    const [lat, lon, nome = "", bairro = ""] = (p.get(k) ?? "").split("~"), l = { lat: Number(lat), lon: Number(lon), nome: nome.slice(0, 120), bairro: bairro.slice(0, 60) };
    return l.nome && noRioDeJaneiro(l) ? l : null;
  });
  return de && para && ehQuando(local) ? { de, para, local } : null;
}

/** @param {string} texto parte do endereço depois do # @returns {{viagem:Viagem, quando:string, selo:string}|null} null se não for uma viagem */
export function lerLink(texto) {
  const p = new URLSearchParams(texto.replace(/^#/, ""));
  const quando = p.get("quando") ?? "";
  if (!ehQuando(quando)) return null;
  const linha = p.get("linha")?.split("~");
  if (linha) {
    const [id, sentido, embarque, desembarque, s = ""] = linha;
    if (!/^[\w-]{1,40}$/.test(id) || ![sentido, embarque, desembarque].every((n) => /^\d{1,3}$/.test(n ?? ""))) return null;
    return { quando, selo: s, viagem: { modo: "linha", linha: id, sentido: Number(sentido), embarque: String(Number(embarque)), desembarque: String(Number(desembarque)) } };
  }
  const [de, para] = [p.get("de"), p.get("para")].map((t) => /** @type {[string,string]|null} */ (t ? [t.split("~")[0], t.split("~")[1] ?? ""] : null));
  return de && para ? { quando, selo: "", viagem: { modo: "reta", origem: de, destino: para } } : null;
}
