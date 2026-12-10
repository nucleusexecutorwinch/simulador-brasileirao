# Simulador Brasileirão: chances de título e rebaixamento

Este simulador do Brasileirão calcula a chance de título, G4 e Z4 da Série A a partir de qualquer rodada. Ele usa só os jogos disputados até ali e sorteia o resto do campeonato 10.000 vezes. Com a temporada de 2026 encerrada, dá para voltar à rodada 19 ou à 28 e comparar o que o modelo previa com a classificação final da CBF.

![Simulador Brasileirão: chances de título e rebaixamento em 10.000 temporadas simuladas](assets/banner.webp)

O simulador roda no navegador, direto do GitHub Pages, sem instalação. A mesma conta sai pelo terminal com Node.js 18 ou mais novo e não tem dependências.

```bash
node cli.mjs simular --ano 2026 --rodada 28
```

Atualizado em 10 de dezembro de 2026, com as 38 rodadas da Série A 2025 e da Série A 2026.

## Como o modelo funciona

Cada clube recebe uma nota de ataque e uma de defesa. Elas saem de um ajuste do modelo de Poisson sobre os jogos já disputados. Os gols esperados do mandante são a média de gols de quem joga em casa vezes o ataque do mandante vezes a defesa do visitante, e o mesmo vale para o visitante com a média de quem joga fora.

```text
λ casa = média casa × ataque(mandante) × defesa(visitante)
λ fora = média fora × ataque(visitante) × defesa(mandante)
```

Ataque acima de 1,00 indica um time que marca mais que a média, defesa abaixo de 1,00 indica um time que sofre menos. As notas levam em conta o adversário, então três gols contra o lanterna pesam menos que três gols contra o líder. O ajuste repete a conta 30 vezes, e depois disso as notas já não mudam.

No começo do campeonato as notas são instáveis, porque dois ou três jogos dizem pouco. Por isso cada clube ganha 10 jogos "virtuais" contra um adversário médio, com placar médio. Esse peso perde força aos poucos: na rodada 10 ele vale tanto quanto os jogos reais, na rodada 30 já pesa só um quarto. O valor 10 saiu de um teste com 0, 3, 6, 10, 15 e 25 jogos nas temporadas 2025 e 2026 (`node scripts/calibrar.mjs`). Pesos maiores melhoraram o Z4 nos dois anos. No título, 2025 preferiu pesos baixos e 2026, altos, e 10 ficou no meio.

A média de gols da liga começa na temporada anterior e vai sendo trocada pela da temporada atual. Na Série A 2025, o mandante fez 1,53 gol por jogo e o visitante, 1,00. Na Série A 2026, foram 583 gols dos mandantes e 428 dos visitantes, 1.011 no total.

Com λ de cada jogo restante, o simulador sorteia os placares pela distribuição de Poisson, soma 3 pontos por vitória e 1 por empate e monta a tabela final pelos critérios do art. 15 do regulamento da Série A 2026: pontos, vitórias, saldo, gols pró e confronto direto (só quando o empate é entre dois clubes). Os cartões, que são o 5º e o 6º critérios, não são simulados, então o empate que sobra vai para sorteio. Isso se repete 10.000 vezes, e cada porcentagem é a fração das temporadas em que o clube terminou naquela faixa.

| Faixa | Posições | O que significa na Série A 2026 |
|---|---|---|
| Título | 1º | Campeão |
| G4 | 1º a 4º | Fase de grupos da Libertadores 2027 (art. 6º) |
| Z4 | 17º a 20º | Rebaixamento para a Série B (art. 8º) |

## Backtest da Série A 2026: o que o modelo via rodada a rodada

O Flamengo terminou a Série A 2026 campeão com 82 pontos, sete à frente do Palmeiras. Botafogo (43), Internacional (41), Remo (32) e Chapecoense (25) caíram. O backtest roda o simulador depois de cada rodada, de 0 a 37, e compara com essa tabela final. Os números abaixo saem de `node cli.mjs backtest --ano 2026` e estão em `resultados/backtest-2026.json`.

| Após a rodada | Favorito do modelo | Chance dada ao Flamengo | Acertos no G4 | Acertos no Z4 | Erro médio de pontos |
|---:|---|---:|---:|---:|---:|
| 5 | São Paulo | 7,1% | 2 de 4 | 2 de 4 | 8,8 |
| 10 | Palmeiras | 10,8% | 3 de 4 | 2 de 4 | 7,9 |
| 15 | Flamengo | 54,0% | 3 de 4 | 2 de 4 | 5,4 |
| 19 | Palmeiras | 35,3% | 3 de 4 | 2 de 4 | 6,0 |
| 25 | Flamengo | 50,5% | 3 de 4 | 3 de 4 | 4,6 |
| 28 | Flamengo | 72,0% | 3 de 4 | 3 de 4 | 3,0 |
| 33 | Flamengo | 80,3% | 3 de 4 | 3 de 4 | 2,4 |
| 35 | Flamengo | 98,3% | 4 de 4 | 3 de 4 | 2,1 |

"Acertos no G4" conta quantos dos quatro clubes com maior chance de G4 terminaram mesmo entre os quatro primeiros. O mesmo vale para o Z4. O erro médio de pontos compara a pontuação média simulada com a real, clube a clube.

O turno foi do Palmeiras. Depois da rodada 19, ele tinha 44 pontos contra 40 do Flamengo, e o modelo dava 63,8% de título ao Palmeiras e 35,3% ao Flamengo. Da rodada 25 em diante o Flamengo não deixou mais de ser o favorito do modelo, e na 28 ele já era campeão em 72,0% das temporadas simuladas.

```text
$ node cli.mjs simular --ano 2026 --rodada 28
Série A 2026, prognóstico após a rodada 28: 100 jogos sorteados 10000 vezes (semente 2026, peso 10)
Clube           Pts agora  Ataque  Defesa  Pts médios  Título %   G4 %   Z4 %
Flamengo               60    1,34    0,74        78,7    72,0   100,0     0,0
Palmeiras              57    1,19    0,69        75,7    27,6    99,9     0,0
Athletico-PR           49    1,11    0,90        64,8     0,3    75,1     0,0
Fluminense             48    1,15    0,98        63,6     0,1    61,5     0,0
...
Botafogo               35    1,10    1,15        49,2     0,0     0,2     3,3
...
Internacional          28    0,86    0,96        41,2     0,0     0,0    58,5
Grêmio                 29    0,86    1,02        41,1     0,0     0,0    56,0
Remo                   23    0,91    1,19        34,5     0,0     0,0    95,8
Chapecoense            18    0,85    1,36        26,9     0,0     0,0   100,0

Resultado real: Flamengo campeão. O modelo dava 72,0% a ele após a rodada 28.
Acertos no G4: 3 de 4. Acertos no Z4: 3 de 4. Erro médio de pontos: 3,0.
```

O backtest também mostra onde o modelo errou. O Cruzeiro tinha 45 pontos e 22,2% de G4 depois da rodada 28 e terminou em 3º, com 72. O Botafogo tinha 3,3% de chance de cair e caiu. O Grêmio, com 56,0%, escapou em 16º, empatado com o Mirassol em pontos, vitórias, saldo, gols pró e confronto direto. A CBF separou os dois pelos cartões amarelos, 96 do Mirassol contra 97 do Grêmio.

Na Série A 2025, o Flamengo também foi campeão, e o modelo já dava 57,4% a ele depois da rodada 4 e 87,4% depois da rodada 19 (`resultados/backtest-2025.json`).

## Usar o simulador

Abra o [simulador no GitHub Pages](https://nucleusexecutorwinch.github.io/simulador-brasileirao/), escolha a temporada e arraste a barra até a rodada. A tabela mostra a posição e os pontos naquele momento, os pontos médios no fim, as chances de título, G4 e Z4 e, para temporadas encerradas, a posição final real. Abaixo da tabela, um gráfico mostra a chance que o modelo deu ao campeão depois de cada rodada.

| Controle | Padrão | Para que serve |
|---|---|---|
| Temporada | 2026 | Série A 2025 ou 2026; 2027 entra quando os dados existirem |
| Rodada | 19 | Jogos até essa rodada contam como disputados, o resto é sorteado |
| Simulações | 10.000 | 50.000 deixa as porcentagens mais estáveis e leva alguns segundos |
| Semente | 2026 | A mesma semente repete exatamente o mesmo resultado |
| Peso da média | 10 | Jogos virtuais com placar médio somados a cada clube |

Com 10.000 simulações, trocar a semente muda as porcentagens em até cerca de 1 ponto percentual. Se o simulador mostra 35,3%, leia como "um pouco mais de um terço".

Na rodada 0 todos os clubes começam com a mesma força, e o simulador só reflete o mando de campo. Para um prognóstico da Série A 2027 antes da 1ª rodada, com força de cada clube tirada da temporada de 2026 e um ajuste para quem sobe da Série B, use o [simulador do Brasileirão 2027 com chances de título e Z4](https://nucleusexecutorwinch.github.io/api-futebol-gratis/simulador-brasileirao/?utm_source=github&utm_medium=readme&utm_campaign=nucleusexecutorwinch).

## Rodar localmente

```bash
git clone https://github.com/nucleusexecutorwinch/simulador-brasileirao.git
cd simulador-brasileirao

npm test                                    # 13 testes, sem internet
node cli.mjs simular --ano 2026 --rodada 19 # prognóstico após a rodada 19
node cli.mjs backtest --ano 2025 --salvar   # rodadas 0 a 37, grava em resultados/
python3 -m http.server 8000                 # página em http://localhost:8000
```

A página precisa de um servidor, mesmo que local, porque carrega os arquivos de `data/` com `fetch`. Aberta direto do disco, o navegador bloqueia a leitura.

O motor está em `sim.js` e é o mesmo no navegador e no Node:

```js
import { simular } from './sim.js';
const r = simular(temporada, 19, { simulacoes: 10000, semente: 2026, peso: 10 });
console.log(r.linhas[0]); // { time, pontos_agora, ataque, defesa, pontos_medios, titulo, g4, g5, z4, posicoes }
```

`posicoes` traz a probabilidade de cada uma das 20 posições, útil para quem quer a faixa da Sul-Americana ou outro corte.

### Série A 2027

Quando o openfootball publicar o arquivo da temporada, um comando baixa os jogos, converte os nomes dos clubes e coloca 2027 na lista de temporadas da página:

```bash
node scripts/atualizar.mjs --ano 2027
```

Hoje ele responde que o arquivo `2027/br.1.json` ainda não existe e não altera nada. Jogos sem placar entram com gols `null`, e o simulador os sorteia. Com a temporada em andamento, a página abre na última rodada completa. Para 2027, a média de gols inicial vem da Série A 2026. Se um clube novo vier com nome que o script não conhece, ele avisa e mantém o nome original; basta acrescentar a linha em `NOMES`.

### Dados

| Arquivo | Conteúdo |
|---|---|
| `data/serie-a-2026.json` | 380 jogos: 277 placares do openfootball (rodadas 1 a 28) e 103 das súmulas da CBF |
| `data/serie-a-2025.json` | 380 jogos do openfootball |
| `data/classificacao-final-2026-cbf.json` | Tabela final da CBF, com cartões |
| `data/classificacao-final-2025-cbf.json` | Tabela final da CBF, com cartões |
| `resultados/backtest-2026.json`, `backtest-2025.json` | Backtest rodada a rodada |

Os placares vêm do [openfootball/football.json](https://github.com/openfootball/football.json), em domínio público (CC0-1.0). O arquivo de 2026 parou de ser atualizado em setembro, com placares até 20 de setembro, por isso as rodadas 29 a 38 e três jogos adiados da rodada 21 foram completados com os resultados da [tabela da Série A 2026 no site da CBF](https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a/2026). Cada um desses 103 jogos traz `"fonte": "cbf"` e o link da súmula. Nos 277 jogos que existem nas duas fontes, os placares são iguais. Com os 380 jogos, a classificação calculada bate com a da CBF nas 20 linhas, em 2025 e em 2026, e um teste confere isso.

## Limitações

- O modelo só enxerga gols. Lesões, troca de técnico, elenco reserva em semana de Libertadores e mercado de transferências ficam de fora.
- A força de cada clube é a mesma do primeiro ao último jogo restante. Um time que melhora no returno, como o Cruzeiro de 2026, aparece atrasado.
- Gols de mandante e visitante são sorteados de forma independente, e isso deixa poucos empates. Ajustado com a temporada inteira, o modelo esperava cerca de 92 empates por ano, e houve 99 em 2025 e 100 em 2026. O 1 a 1 saiu mais vezes do que o previsto (55 contra 43 em 2026), e o 0 a 0, menos.
- "Após a rodada N" segue a numeração da CBF. Jogo adiado conta na rodada original, mesmo que tenha sido disputado semanas depois. Em 2026 foram nove jogos assim, quatro deles da rodada 21, e o último, Chapecoense 0 x 2 Vasco, só foi jogado em 14 de novembro.
- Na rodada 0 não há informação sobre os clubes, e o favorito que aparece é ruído do sorteio.
- As vagas da Libertadores além do G4 dependem da Copa do Brasil e das copas da Conmebol, por isso o simulador não calcula uma "chance de Libertadores" fechada.

## FAQ

### Como funciona um simulador do Brasileirão?

Ele transforma o desempenho de cada clube em gols esperados por jogo, sorteia os placares das partidas que faltam e repete o campeonato milhares de vezes. A chance de título é a fração dessas temporadas em que o clube terminou em 1º. Aqui são 10.000 temporadas por padrão.

### Dá para simular o Brasileirão a partir de uma rodada específica?

Dá. Escolha a rodada na barra da página ou use `--rodada N` no terminal. Os jogos até essa rodada entram com o placar real, e o resto é sorteado. Com uma temporada já encerrada, o simulador mostra ao lado a posição final real.

### Qual a chance de rebaixamento de um time no Brasileirão?

É a porcentagem da coluna Z4, ou seja, em quantas das 10.000 temporadas simuladas o clube terminou entre o 17º e o 20º lugar. Depois da rodada 28 de 2026, por exemplo, o Internacional caía em 58,5% delas e caiu de fato.

### O simulador acerta o campeão?

Na Série A 2025, o Flamengo foi o favorito do modelo em 33 das 35 rodadas entre a 3ª e a 37ª. Na Série A 2026, o Palmeiras foi favorito em boa parte do turno, e o Flamengo só passou a liderar o prognóstico de forma estável a partir da rodada 25. O número é uma probabilidade, não uma previsão fechada. Com 72% de chance, em cerca de 3 de cada 10 temporadas simuladas outro clube foi campeão.

### Vai ter simulador da Série A 2027?

Vai. O código já lê qualquer temporada no formato do openfootball, e `node scripts/atualizar.mjs --ano 2027` acrescenta o ano assim que o arquivo existir. Antes disso, o prognóstico de pré-temporada está na página do simulador 2027 indicada acima.

## Licença

Código sob licença MIT (arquivo `LICENSE`). Os placares do openfootball são de domínio público (CC0-1.0). Os 103 placares de 2026 que faltavam no openfootball e as tabelas finais vêm do site da CBF, com o link da súmula em cada jogo. Para ler os jogos em pandas, o cliente [api-futebol-brasileiro](https://github.com/nucleusexecutorwinch/api-futebol-brasileiro) usa a mesma fonte.
