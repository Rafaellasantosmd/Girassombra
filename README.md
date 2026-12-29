# Girassombra

O girassol vira para o sol. O Girassombra vira para a sombra: você diz qual ônibus vai pegar e ele mostra de que lado sentar para pegar menos sol, pelo trajeto da linha e pela posição do sol no horário da viagem. Começa pelo município do Rio de Janeiro.

**Situação:** a tela funciona, mas o resultado ainda é um exemplo fixo. O cálculo não foi escrito, então não use para escolher seu lugar.

## Pastas

| Pasta | O que tem |
| --- | --- |
| `site/` | A tela, em HTML, CSS e JavaScript, sem etapa de build |
| `calculo/` | O cálculo do lado do sol, em Rust. Por enquanto só os tipos |

O site e o cálculo se encontram em uma função só, `calcularLado`, em `site/calculo.js`. Para ligar o cálculo de verdade, troque o corpo dela e devolva `exemplo: false`. O aviso preto no topo de `site/index.html` é fixo e precisa sair junto.

## Abrir o site

Com o Node.js instalado, na raiz do projeto:

    npx serve site

Abrir o `index.html` com dois cliques não funciona, porque o navegador bloqueia módulos JavaScript em `file://`.

## Rodar o cálculo

Com o [Rust](https://rustup.rs) instalado, na raiz do projeto:

    cargo run
    cargo test

Se o projeto estiver em uma pasta sincronizada (OneDrive, Dropbox), mande a compilação para fora dela. Crie `.cargo/config.toml` na raiz, que o git ignora:

    [build]
    target-dir = "C:/caminho/fora/da/sincronizacao"

## Dados

Linhas e pontos: SMTR, Prefeitura do Rio, [data.rio](https://www.data.rio) (CC BY 4.0), cópia de maio de 2026. O site usa só uma amostra: três linhas, com alguns pontos de cada.

## Licença

Ainda não definida.
