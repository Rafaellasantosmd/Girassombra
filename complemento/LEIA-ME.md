# Linhas complementares

Linhas em circulação que não estão no GTFS da Prefeitura, ou que mudaram de trajeto depois dele. Um arquivo por linha, `<id>.json`. O gerador junta estas linhas às oficiais a cada atualização e nunca apaga esta pasta. Se a Prefeitura passar a publicar uma linha com o mesmo número, vale a dela.

```json
{
  "id": "GPS222",
  "numero": "222",
  "nome": "Origem - Destino",
  "outro": "",
  "data": "2026-12-30",
  "sentidos": [{
    "destino": "Destino",
    "circular": false,
    "tracado": [[-22.90, -43.20], [-22.91, -43.21]],
    "paradas": [["Nome do ponto", 0, 0], ["Outro ponto", 1, 300]]
  }]
}
```

- `data`: dia em que o trajeto foi reconstruído. Aparece no site junto da resposta.
- `tracado`: latitude e longitude, na ordem da viagem.
- `paradas`: nome, posição no `tracado` (a partir de 0) e segundos desde a primeira parada, sempre crescentes. Inclua no `tracado` um vértice para cada parada.
- `fonte`: opcional. `"mapa"` diz que o trajeto veio do mapa oficial de itinerários e que os pontos de parada são estimados. Sem o campo, o site diz que o trajeto veio do GPS.
- `substitui`: opcional, só para linha do mapa. Lista de `route_id` do GTFS que esta linha substitui, enquanto a data dela for maior que a do GTFS.
- `rotas`: opcional, só para linha do mapa. Outros `route_id` que a mesma linha tem em arquivos da Prefeitura. A busca de caminhos ainda responde com eles, e é assim que o site acha a linha atual.
- Nomes repetidos devem ser diferenciados, como em "Praça X (ida)" e "Praça X (volta)".

Os arquivos com `"fonte": "mapa"` são gerados por `scripts/itinerarios.mjs`, que roda na rotina semanal e troca todos eles. Não edite à mão. Se o mapa não responder, os anteriores ficam.

Para conferir e publicar, envie o arquivo para a branch `main`: a rotina do GitHub gera os dados. Um arquivo inválido faz a rotina falhar, e o site continua com os dados anteriores.
