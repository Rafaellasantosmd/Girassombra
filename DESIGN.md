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
- Alvo de toque com pelo menos 44 px. Nada pode depender de deslizar o dedo: sempre há um botão que faz o mesmo.
- Cada tela tem endereço próprio, para o voltar do celular funcionar.

## Movimento
- Movimento explica: de onde a tela veio, o que mudou, de que lado está o sol. Só o mascote e os raios se mexem sem motivo, e devagar.
- Toque responde em menos de 0,1 s e nenhuma troca passa de 0,5 s. A chegada do ônibus e a do sol podem passar um pouco.
- Tudo fica no bloco "movimento" de `estilo.css`, que não roda com "Animações" desligado nem com o pedido de menos movimento do aparelho.

## Letra
- `--titulo` em títulos, rótulos e botão principal. `--texto` no resto. Nada abaixo de 15 px.

## Mascote
- Um só, sem edição. Use os SVGs de `mascote/`. Não mude cor, óculos ou proporção.
- Contorno branco sempre. Mínimo de 40 px para a cabeça e 110 px para o corpo inteiro.
- Nunca entre a pessoa e a resposta. A fala dele é extra e fica escondida do leitor de tela.

## Personalização
- O padrão funciona sem tocar em nada. Personalizar nunca é etapa obrigatória.
- Toda mudança vale na hora, deixa o site completo e pode ser desfeita.
- A resposta do lado não pode ser escondida nem mudar de lugar.
- Sem sequência de dias, item bloqueado, aviso para voltar ou texto que culpa.

## Escrita
- Faça: "Sente do lado esquerdo". Não faça: "Exposição solar otimizada à esquerda".
- Sem travessão e sem rótulo em caixa alta. O letreiro do ônibus é a exceção.
