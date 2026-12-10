#!/usr/bin/env node
// Compara pesos da média (jogos virtuais) no backtest das temporadas com tabela final.
// Uso: node scripts/calibrar.mjs [--simulacoes 2000]
import { carregar } from '../cli.mjs';
import { simular, avaliar } from '../sim.js';

const i = process.argv.indexOf('--simulacoes');
const simulacoes = i > 0 ? Number(process.argv[i + 1]) : 2000;
const f = (x, d) => x.toFixed(d).replace('.', ',');
console.log(`Média das rodadas 1 a 37, ${simulacoes} simulações por rodada, semente 1`);
console.log('Peso  Ano   Brier título  Brier Z4  Erro pts');
for (const peso of [0, 3, 6, 10, 15, 25]) {
  for (const ano of [2025, 2026]) {
    const { temporada, mediaInicial, final } = carregar(ano);
    let bt = 0; let bz = 0; let ep = 0;
    for (let r = 1; r < 38; r += 1) {
      const a = avaliar(simular(temporada, r, { simulacoes, semente: 1, peso, mediaInicial }), final);
      bt += a.brier_titulo; bz += a.brier_z4; ep += a.erro_medio_pontos;
    }
    console.log(`${String(peso).padStart(4)}  ${ano}  ${f(bt / 37, 4).padStart(12)}  ${f(bz / 37, 4).padStart(8)}  ${f(ep / 37, 2).padStart(8)}`);
  }
}
