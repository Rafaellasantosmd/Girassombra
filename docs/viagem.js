// Transforma uma viagem guardada, vinda do formulário ou de um link, em pontos para o cálculo.
import { distancia } from "./calculo.js";
import { acharLinha, lerLinhas, lerLocais, lerSentidos, desembarques, trechoPerto, paradasDaViagem, pontosDaLinha, pontosEmReta, viagemDeVolta } from "./dados.js";
import { selo } from "./link.js";
import { dataBR } from "./base.js";

const lidos = new Map();
/** Lê uma vez só. Se falhar, tenta de novo no próximo pedido. */
function umaVez(chave, ler) {
  if (!lidos.has(chave)) lidos.set(chave, ler().catch((e) => { lidos.delete(chave); throw e; }));
  return lidos.get(chave);
}
export const linhas = () => umaVez("linhas", lerLinhas);
export const locais = () => umaVez("locais", lerLocais);
export const sentidosDa = (id) => umaVez(`linha ${id}`, () => lerSentidos(id));

export function montarLinha(linha, sentidos, i, de, ate) {
  const s = sentidos[i], nomes = [s.paradas[de].nome, s.paradas[ate].nome];
  const para = s.circular ? "circular" : `para ${s.destino}`;
  return {
    reta: false, nomes, titulo: `Linha ${linha.numero} ${para}`, texto: `Linha ${linha.numero} ${para}, de ${nomes[0]} até ${nomes[1]}`,
    ressalva: linha.fonte === "mapa" ? `Trajeto do mapa oficial da Prefeitura de ${dataBR(linha.estimada)}. Os pontos de parada foram estimados pelo caminho e podem ter erros.` : linha.estimada ? `Esta linha não está no arquivo da Prefeitura. O trajeto foi reconstruído pelo GPS dos ônibus em ${dataBR(linha.estimada)} e pode ter erros.` : "",
    inteira: de === 0 && ate === s.paradas.length - 1,
    viagem: { modo: "linha", linha: linha.id, sentido: i, embarque: String(de), desembarque: String(ate) },
    pontos: pontosDaLinha(s, de, ate), paradas: paradasDaViagem(s, de, ate), volta: volta(linha, sentidos, i, de, ate),
  };
}
function volta(linha, sentidos, i, de, ate) {
  const v = viagemDeVolta(sentidos, i, de, ate);
  return v && { viagem: { modo: "linha", linha: linha.id, sentido: v.sentido, embarque: String(v.de), desembarque: String(v.ate) }, nomes: [v.de, v.ate].map((p) => sentidos[v.sentido].paradas[p].nome) };
}

const chaveLocal = (l) => (l.aqui || l.achado ? null : [l.nome, l.bairro]);
export function montarReta(de, para) {
  const viagem = { modo: "reta", origem: chaveLocal(de), destino: chaveLocal(para) };
  return {
    reta: true, nomes: [de.nome, para.nome], titulo: "De onde para onde", texto: `De ${de.nome} até ${para.nome}`,
    ressalva: distancia(de, para) < 4000 ? "Em viagem curta, as curvas pesam mais e esta estimativa erra mais. Se souber a linha, procure por ela." : "",
    viagem, lugares: [de, para], pontos: pontosEmReta(de, para), paradas: [],
    volta: viagem.origem && viagem.destino ? { viagem: { modo: "reta", origem: viagem.destino, destino: viagem.origem }, nomes: [para.nome, de.nome] } : null,
  };
}
/** Um ônibus vindo da busca de caminhos, achado nos dados do site. mudou: a linha tem trajeto novo e não passa mais ali. */
export async function acharTrecho({ rota, numero, de, ate }) {
  const linha = acharLinha((await linhas()).linhas, rota, numero);
  if (!linha) return null;
  const sentidos = await sentidosDa(linha.id), novo = linha.fonte === "mapa", t = trechoPerto(sentidos, de, ate, novo ? 200 : 60);
  // O destino do site já passou pela correção de letreiros trocados. O da busca, não.
  return { linha, destino: t && (sentidos[t.sentido].circular ? "" : sentidos[t.sentido].destino), circular: !!t && sentidos[t.sentido].circular, m: t && montarLinha(linha, sentidos, t.sentido, t.de, t.ate), mudou: novo && !t };
}
/** Menos que isto não dá direção confiável. */
export const pertoDemais = (de, para) => distancia(de, para) < 1000;

/**
 * Abre uma viagem guardada ou de link. Devolve null se ela não existe mais nos dados.
 * Os pontos são guardados pela posição na linha, que muda quando a Prefeitura mexe no trajeto. Por isso confere os nomes.
 * @param {any} v @param {{nomes?:string[], resumo?:string, selo?:string}} [prova]
 */
export async function carregarViagem(v, prova = {}) {
  if (v?.modo === "reta") {
    const lista = await locais();
    const [de, para] = [v.origem, v.destino].map((k) => Array.isArray(k) && lista.find((x) => x.nome === k[0] && x.bairro === k[1]));
    return de && para && !pertoDemais(de, para) ? montarReta(de, para) : null;
  }
  const linha = (await linhas()).linhas.find((x) => x.id === v?.linha);
  if (!linha) return null;
  const sentidos = await sentidosDa(linha.id), s = sentidos[v.sentido];
  if (!s) return null;
  let [de, ate] = [Number(v.embarque), Number(v.desembarque)];
  if (prova.nomes) {
    const achar = (i, nome) => (s.paradas[i]?.nome === nome ? i : s.paradas.findIndex((p) => p.nome === nome));
    [de, ate] = [achar(de, prova.nomes[0]), achar(ate, prova.nomes[1])];
  }
  if (!s.paradas[de] || !s.paradas[ate] || !desembarques(s, de).includes(ate)) return null;
  const m = montarLinha(linha, sentidos, v.sentido, de, ate);
  if (prova.selo && prova.selo !== selo(m.nomes)) return null;
  if (!prova.nomes && prova.resumo && !prova.resumo.endsWith(`de ${m.nomes[0]} até ${m.nomes[1]}`.slice(-60)) && prova.resumo.length < 160) return null;
  return m;
}
