# Girassombra

O girassol vira para o sol. O Girassombra vira para a sombra: você diz qual ônibus vai pegar e ele mostra de que lado sentar para pegar menos sol, pelo trajeto e pela posição do sol no horário da viagem. Começa pelo município do Rio de Janeiro.

**Situação:** o cálculo e as linhas são reais, mas a resposta ainda não foi conferida em viagens de verdade.

## O que faz

- **Pela linha:** 513 linhas da Prefeitura, com o trajeto entre o ponto em que você sobe e o ponto em que desce. Dá para achar o ponto pelo nome ou pela localização.
- **Por endereço:** de um endereço a outro, mostra os ônibus e BRTs, as trocas e o lado em cada um. Trem, metrô e VLT ainda não entram. Precisa de internet. Se a busca falhar, sobra a estimativa pela direção geral.
- **Em outra hora:** o lado em cada hora do dia, até quando a resposta vale e se ela muda na outra época do ano.
- **Volta e link:** pergunta a hora da volta e calcula o lado dela e compartilha a resposta pronta.
- **Minhas viagens:** guarda viagens pela linha ou por endereço, com nome, cor e ícone. As de linha mostram o lado sem precisar abrir. A cor aparece na lista e no mapa.
- **Lugares salvos:** até seis, como Casa e Trabalho, para não digitar o endereço de novo. Ficam só no aparelho.
- **Ajustes:** aparência, leitura e movimento, preferências, instalação e o que está guardado. Fica só no aparelho.
- **No celular:** dá para instalar na tela inicial. Depois da primeira visita, o cálculo funciona sem internet.
- **Mapa:** mostra o caminho do ônibus, em que parte dele o sol bate em cada lado e de onde o sol vem. A mesma informação aparece em texto.

## Abrir no computador

Com o Node.js 22 ou mais novo, na raiz do projeto:

    npm start

Não há dependências para instalar nem etapa de build.

## Arquivos

| Caminho | O que tem |
| --- | --- |
| `docs/` | O site publicado. O nome é exigência do GitHub Pages |
| `docs/calculo.js`, `horarios.js` | Posição do sol, lado do ônibus e resposta em outras horas. Só contas |
| `docs/dados.js`, `viagem.js`, `link.js` | Leitura dos dados, montagem da viagem e viagem escrita no endereço |
| `docs/app.js`, `mapa.js`, `ceu.js`, `clima.js` | Busca, resultado, mapa, texto do sol e previsão de nuvens |
| `docs/rotas.js`, `caminhos.js` | Busca de endereço e de caminhos pela [Transitous](https://transitous.org), e a tela de opções. Só consulta quando a pessoa pede e guarda a resposta por 10 minutos |
| `docs/telas.js`, `base.js` | Navegação entre telas e peças usadas por todas |
| `docs/ajustes.js`, `preferencias.js`, `temas.js`, `cena.js`, `icones.js` | Ajustes, cores com contraste garantido e desenhos |
| `docs/seletor.js`, `cores.js` | Seletor de cores e as contas dele |
| `docs/viagens.js`, `instalar.js`, `sw.js` | Viagens guardadas, instalação e uso sem internet |
| `docs/relato.js` | Aviso de erro. O endereço do formulário fica no começo do arquivo. Sem ele, o aviso vai pelo GitHub |
| `docs/montar.js`, `montar.css` | Tela de montar o site em etapas, com visualizador |
| `docs/mascotes.js`, `mascotes/`, `mascote/` | Nomes, falas e desenhos dos mascotes. `mascote/` é o girassol, o ícone e o cartão. O girassol sai de `scripts/mascote/` |
| `docs/dados/` | Dados gerados. Não edite à mão |
| `scripts/gerar-dados.mjs` | Gera `docs/dados` a partir do GTFS |
| `scripts/itinerarios.mjs` | Completa as linhas com o mapa oficial de itinerários |
| `complemento/` | Linhas que faltam no arquivo da Prefeitura |
| `DESIGN.md` | Regras de cor, letra, mascote e escrita |
| `testes/` | Testes do cálculo, dos dados e do site |

    npm test        # testes
    npm run tipos   # confere os tipos escritos nos comentários
    npm run versao  # rode depois de mexer em docs/, fora docs/dados

Quem já visitou o site tem uma cópia dele no aparelho. `npm run versao` marca a versão nova em `docs/sw.js`, e é isso que faz essa cópia ser trocada. Se esquecer, o teste falha e avisa. Arquivo novo em `docs/` precisa entrar na lista `ARQUIVOS` de `sw.js`.

## Como decide o lado

Para cada segmento do trajeto, compara a direção do ônibus com a direção e a altura do sol na hora em que ele passa ali, pelo horário programado. Soma o tempo de sol em cada lado e recomenda o que tem menos. Se a diferença for menor que 10 pontos percentuais, responde "tanto faz".

O cálculo supõe céu aberto: não considera prédios, morros, túneis nem atraso. Quando a previsão é de céu fechado, o site avisa à parte e não muda a resposta.

## Dados

Toda segunda-feira, uma rotina do GitHub Actions baixa o GTFS da Prefeitura e gera `docs/dados`. Ela só publica se algo mudou e os testes passaram. Se o arquivo vier quebrado ou com mais de 10% das linhas faltando, a rotina falha e o site continua com os dados anteriores.

O arquivo atual é de 03/06/2026. Para as linhas que faltam nele ou mudaram depois, a rotina usa o mapa oficial de itinerários da Prefeitura, que é mais novo. O mapa não diz onde cada linha para, então nelas os pontos são estimados e o site avisa. Se o mapa não responder, ficam os trajetos anteriores. Outras linhas podem entrar por [`complemento/`](complemento/LEIA-ME.md), que a rotina não apaga.

Para gerar no computador, baixe e abra o [GTFS da SMTR](https://dados.mobilidade.rio/gtfs/schedule) em uma pasta e rode:

    node scripts/gerar-dados.mjs <pasta do GTFS>
    npm test

## Créditos

- Linhas, pontos e trajetos: SMTR, Prefeitura do Rio, [data.rio](https://www.data.rio) (CC BY 4.0), simplificados.
- Bairros: Instituto Pereira Passos, Prefeitura do Rio.
- Previsão de nuvens: [Open-Meteo](https://open-meteo.com) (CC BY 4.0).
- Mapa: [OpenFreeMap](https://openfreemap.org), OpenMapTiles e OpenStreetMap.

O Girassombra é independente, sem vínculo com a Prefeitura nem com as empresas de ônibus. A Transitous e a Open-Meteo são gratuitas só para uso não comercial: com anúncio ou cobrança, é preciso trocar ou contratar.

## Licença

Código sob a [licença MIT](LICENSE). Os dados das linhas, dos bairros e do mapa seguem as licenças das fontes, em Créditos.
