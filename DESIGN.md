# Design do Girassombra

Uma flor de óculos escuros, na sombra, de costas para o sol. O humor fica no mascote e na fala dele. A resposta é séria, curta e aparece primeiro.

## Cores
- O topo é dividido em diagonal: sol de um lado (`--topo`), sombra do outro (`--cena-sombra`). É a marca do site.
- A pessoa escolhe só duas cores, céu e sombra. O resto sai de `temas.js`. Não escreva cor de texto fixa: use as variáveis.
- `--azul` é o nome da cor de ação e do lado recomendado, mesmo quando o tema não é azul.
- Laranja no ônibus visto de cima é sempre o lado do sol, em qualquer tema. O texto diz o mesmo.
- O sol da cena fica onde ele está agora. De noite vira lua.

## Celular primeiro
- Desenhe em 360 x 740. O campo de busca e o botão principal aparecem sem rolar.
- As três abas ficam embaixo. Tela de dentro desliza da direita e tem voltar no alto. Escolha longa abre em folha que sobe de baixo.
- Alvo de toque com pelo menos 48 px. Nada pode depender de deslizar o dedo: sempre há um botão que faz o mesmo.
- No celular em "Site para computador", o navegador finge uma tela larga. O começo do `index.html` percebe isso, marca `data-celular` e aumenta tudo por `--tela`. Regras de tela larga ficam sob `:root:not([data-celular])`, e o código pergunta por `telaLarga()`.
- Cada tela tem endereço próprio, para o voltar do celular funcionar.

## Movimento
- Movimento explica: de onde a tela veio, o que mudou, de que lado está o sol. Só o mascote e os raios se mexem sem motivo, e devagar.
- Toque responde em menos de 0,1 s e nenhuma troca passa de 0,5 s. A chegada do ônibus e a do sol podem passar um pouco.
- Tudo fica no bloco "movimento" de `estilo.css`, que não roda com "Animações" desligado nem com o pedido de menos movimento do aparelho.
- A entrada de um desenho roda uma vez: a do ônibus do topo só na abertura do site, a do resultado só quando a resposta é nova. Use `animar()`, que tira a classe no fim.

## Letra
- `--titulo` em títulos, rótulos e botão principal. `--texto` no resto. Nada abaixo de 16 px, e o texto comum tem 18 px.

## Mascote
- São seis plantas prontas, em `mascotes.js`. A pessoa escolhe uma, ou nenhuma, e não edita o desenho. Não mude cor, óculos ou proporção. O girassol é o padrão e a marca do site.
- Leia o caminho em `imagens[pose]`. Carregue só as poses do escolhido.
- Cada mascote tem um conjunto só de falas, simples e sem gíria. Visual pronto e sorteio não trocam nem tiram o mascote.
- Contorno branco sempre. Mínimo de 40 px para a cabeça e 110 px para o corpo inteiro.
- Nunca entre a pessoa e a resposta. A fala dele é extra e fica escondida do leitor de tela.

## Personalização
- O padrão funciona sem tocar em nada. Personalizar nunca é etapa obrigatória.
- A tela de montar (`montar.js`) só abre quando a pessoa pede, em Ajustes ou no convite embaixo do botão de busca. Quem chega pela primeira vez vê a busca. No celular o visualizador fica em cima; em tela larga, à esquerda. Etapa nova só se for uma escolha que se vê no visualizador.
- Toda mudança vale na hora, deixa o site completo e pode ser desfeita.
- A resposta do lado não pode ser escondida nem mudar de lugar.
- Sem sequência de dias, item bloqueado, aviso para voltar ou texto que culpa.

## Escrita
- Faça: "Sente do lado esquerdo". Não faça: "Exposição solar otimizada à esquerda".
- Sem travessão e sem rótulo em caixa alta. O letreiro do ônibus é a exceção.

## Noite

No modo claro, à noite, só o topo da tela de busca escurece, com lua e estrelas. As prévias dos Ajustes continuam de dia, para mostrar a cor de céu escolhida.

## Mapa

- Cada lado tem cor e desenho próprios: laranja cheio é sol na esquerda, azul com fio branco é sol na direita, cinza é sem sol, pontilhado é a pé. As setas mostram o sentido.
- Viagem guardada ganha a cor que a pessoa escolheu: contorno por fora do branco e placas de “Suba” e “Desça”. O traço de dentro é sempre o do sol, e a legenda explica o contorno.
- O sol fica na borda de onde ele vem. Quase a pino, sem raios. À noite, some.
- Sem o caminho real, só os dois lugares aparecem. Linha reta nunca: pareceria o trajeto.
- O texto embaixo do mapa diz o mesmo que o desenho, e as fontes ficam ali, sem cobrir o mapa.
