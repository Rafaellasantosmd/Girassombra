// Acha linhas em que a Prefeitura trocou o destino da ida com o da volta.
// O destino precisa bater com o ponto final. Se bate com o primeiro ponto, e não com o último, está ao contrário.

const simples = (s) => ` ${s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
/** @param {{nome:string, bairro:string}} ponta */
const bate = (destino, ponta) => simples(destino).trim() !== "" && [ponta.nome, ponta.bairro].some((x) => simples(x).includes(simples(destino)));

/**
 * @param {{destino:string, circular:boolean, inicio:{nome:string, bairro:string}, fim:{nome:string, bairro:string}}[]} sentidos
 * @returns {"certo"|"trocado"|"duvida"} trocado só quando os dois sentidos estão ao contrário
 */
export function conferirDestinos(sentidos) {
  if (sentidos.some((s) => s.circular)) return "certo";
  const contra = sentidos.filter((s) => bate(s.destino, s.inicio) && !bate(s.destino, s.fim)).length;
  if (!contra) return "certo";
  return contra === 2 && sentidos.length === 2 && simples(sentidos[0].destino) !== simples(sentidos[1].destino) ? "trocado" : "duvida";
}
