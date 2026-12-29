# Girassombra

O girassol vira para o sol. O Girassombra vira para a sombra: você diz qual ônibus vai pegar e ele mostra de que lado sentar para pegar menos sol, pelo trajeto e pela posição do sol no horário da viagem. Começa pelo município do Rio de Janeiro.

**Situação:** o cálculo e as linhas são reais, mas a resposta ainda não foi conferida em viagens de verdade.

## O que faz

- **Pela linha:** 494 linhas da Prefeitura, com o trajeto entre o ponto em que você sobe e o ponto em que desce.
- **De onde para onde:** estimativa em linha reta, para quando a linha não está nos dados.
- **Do meu jeito:** cores, ônibus, letreiro, letra, tamanho do texto e ordem das telas. Fica guardado só no aparelho.
- **Minhas viagens:** guarda viagens e responde com um toque.
- **Mapa:** mostra em que parte do caminho o sol bate em cada lado. A mesma informação aparece em texto.

## Abrir no computador

Com o Node.js 22 ou mais novo, na raiz do projeto:

    npm start

Não há dependências para instalar nem etapa de build.

## Arquivos

| Caminho | O que tem |
| --- | --- |
| `docs/` | O site publicado. O nome é exigência do GitHub Pages |
| `docs/calculo.js` | Posição do sol e lado do ônibus. Só contas |
| `docs/dados.js` | Leitura dos dados e montagem da viagem |
| `docs/mapa.js` | Mapa, com MapLibre e OpenFreeMap |
| `docs/app.js` | Formulário e resultado |
| `docs/visual.js`, `temas.js`, `cena.js`, `icones.js` | Personalização, cores com contraste garantido e desenhos |
| `docs/mascote/` | O mascote. Os desenhos saem de `scripts/mascote/` |
| `docs/dados/` | Dados gerados. Não edite à mão |
| `scripts/gerar-dados.mjs` | Gera `docs/dados` a partir do GTFS |
| `complemento/` | Linhas que faltam no arquivo da Prefeitura |
| `DESIGN.md` | Regras de cor, letra, mascote e escrita |
| `testes/` | Testes do cálculo e dos dados |

    npm test        # testes
    npm run tipos   # confere os tipos escritos nos comentários

## Como decide o lado

Para cada segmento do trajeto, compara a direção do ônibus com a direção e a altura do sol na hora em que ele passa ali, pelo horário programado. Soma o tempo de sol em cada lado e recomenda o que tem menos. Se a diferença for menor que 10 pontos percentuais, responde "tanto faz".

O cálculo supõe céu aberto: não considera nuvens, prédios, morros, túneis nem atraso.

## Dados

Toda segunda-feira, uma rotina do GitHub Actions baixa o GTFS da Prefeitura e gera `docs/dados`. Ela só publica se algo mudou e os testes passaram. Se o arquivo vier quebrado ou com mais de 10% das linhas faltando, a rotina falha e o site continua com os dados anteriores.

O arquivo atual é de 03/06/2026 e algumas linhas em circulação não estão nele, como 222, 439 e 463. Linhas assim podem entrar por [`complemento/`](complemento/LEIA-ME.md), que a rotina não apaga.

Para gerar no computador, baixe e abra o [GTFS da SMTR](https://dados.mobilidade.rio/gtfs/schedule) em uma pasta e rode:

    node scripts/gerar-dados.mjs <pasta do GTFS>
    npm test

## Créditos

- Linhas, pontos e trajetos: SMTR, Prefeitura do Rio, [data.rio](https://www.data.rio) (CC BY 4.0), simplificados.
- Bairros: Instituto Pereira Passos, Prefeitura do Rio.
- Mapa: [OpenFreeMap](https://openfreemap.org), OpenMapTiles e OpenStreetMap.

## Licença

Ainda não definida.
