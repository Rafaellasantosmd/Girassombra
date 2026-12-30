// Previsão de nuvens, pela Open-Meteo. Usa sempre o mesmo ponto no meio da cidade: a viagem da pessoa não é enviada.
const FONTE = "https://api.open-meteo.com/v1/forecast?latitude=-22.9&longitude=-43.3&hourly=cloud_cover&timezone=America%2FSao_Paulo&forecast_days=7";
/** Acima disto o sol direto é raro. */
const FECHADO = 85;
let pedido = null, feitoEm = 0;

/** @param {string} local "2026-12-30T08:00" @returns {Promise<number|null>} nuvens de 0 a 100, só quando o céu deve estar fechado */
export async function ceuFechado(local) {
  if (!pedido || Date.now() - feitoEm > 36e5) {
    feitoEm = Date.now();
    pedido = fetch(FONTE, { signal: AbortSignal.timeout?.(6000) }).then((r) => { if (!r.ok) throw new Error(`previsão: ${r.status}`); return r.json(); });
    pedido.catch(() => { pedido = null; });
  }
  const { hourly } = await pedido;
  const nuvens = hourly.cloud_cover[hourly.time.indexOf(`${local.slice(0, 13)}:00`)];
  return nuvens >= FECHADO ? nuvens : null;
}
