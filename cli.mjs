#!/usr/bin/env node
// Uso:
//   node cli.mjs simular --ano 2026 --rodada 19 [--simulacoes 10000] [--semente 2026] [--peso 6]
//   node cli.mjs backtest --ano 2026 [--simulacoes 10000] [--passo 1] [--salvar]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { simular, avaliar, mediaDaTemporada, ultimaRodadaCompleta, PADRAO } from './sim.js';

const raiz = dirname(fileURLToPath(import.meta.url));
const lerJson = (p) => JSON.parse(readFileSync(join(raiz, 'data', p), 'utf8'));

export function carregar(ano) {
  const lista = lerJson('temporadas.json').temporadas;
  const item = lista.find((t) => t.ano === ano);
  if (!item) throw new Error(`Temporada ${ano} não está em data/temporadas.json. Rode: node scripts/atualizar.mjs --ano ${ano}`);
  const temporada = lerJson(item.arquivo);
  const anterior = lista.find((t) => t.ano === ano - 1);
  const mediaInicial = anterior ? mediaDaTemporada(lerJson(anterior.arquivo)) : undefined;
  const final = item.classificacao_final ? lerJson(item.classificacao_final).classificacao : undefined;
  return { temporada, mediaInicial, final };
}

function args(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[(i += 1)] : true;
      o[k] = v;
    }
  }
  return o;
}

const pct = (x) => x.toFixed(1).replace('.', ',').padStart(6);
const num = (x, d = 2) => x.toFixed(d).replace('.', ',');

function main() {
  const [cmd = 'simular', ...resto] = process.argv.slice(2);
  const o = args(resto);
  const ano = Number(o.ano || 2026);
  const opcoes = {
    simulacoes: Number(o.simulacoes || PADRAO.simulacoes),
    semente: Number(o.semente || PADRAO.semente),
    peso: Number(o.peso ?? PADRAO.peso),
  };
  const { temporada, mediaInicial, final } = carregar(ano);
  opcoes.mediaInicial = mediaInicial;

  if (cmd === 'simular') {
    const rodada = o.rodada !== undefined ? Number(o.rodada) : ultimaRodadaCompleta(temporada);
    const r = simular(temporada, rodada, opcoes);
    console.log(`Série A ${ano}, prognóstico após a rodada ${rodada}: ${r.jogos_restantes} jogos sorteados ${r.simulacoes} vezes (semente ${r.semente}, peso ${opcoes.peso})`);
    console.log('Clube           Pts agora  Ataque  Defesa  Pts médios  Título %   G4 %   Z4 %');
    for (const l of r.linhas) {
      console.log(`${l.time.padEnd(15)} ${String(l.pontos_agora).padStart(9)}  ${num(l.ataque).padStart(6)}  ${num(l.defesa).padStart(6)}  ${num(l.pontos_medios, 1).padStart(10)}  ${pct(l.titulo)}  ${pct(l.g4)}  ${pct(l.z4)}`);
    }
    if (final && rodada < temporada.rodadas) {
      const a = avaliar(r, final);
      console.log(`\nResultado real: ${a.campeao} campeão. O modelo dava ${num(a.chance_campeao, 1)}% a ele após a rodada ${rodada}.`);
      console.log(`Acertos no G4: ${a.acertos_g4} de 4. Acertos no Z4: ${a.acertos_z4} de 4. Erro médio de pontos: ${num(a.erro_medio_pontos, 1)}.`);
    }
    if (o.salvar) salvar(`simulacao-${ano}-rodada-${rodada}.json`, r);
  } else if (cmd === 'backtest') {
    if (!final) throw new Error(`Sem classificação final de ${ano} para comparar.`);
    const passo = Number(o.passo || 1);
    const linhas = [];
    console.log(`Backtest Série A ${ano}: prognóstico após cada rodada contra a classificação final da CBF (${opcoes.simulacoes} simulações, peso ${opcoes.peso})`);
    console.log('Rodada  Favorito        Chance do campeão  Brier título  Brier Z4  G4 certos  Z4 certos  Erro pts');
    for (let rod = 0; rod < temporada.rodadas; rod += passo) {
      const a = avaliar(simular(temporada, rod, opcoes), final);
      linhas.push(a);
      console.log(`${String(rod).padStart(6)}  ${a.favorito.padEnd(15)} ${pct(a.chance_campeao).padStart(17)}  ${num(a.brier_titulo, 4).padStart(12)}  ${num(a.brier_z4, 4).padStart(8)}  ${String(a.acertos_g4).padStart(9)}  ${String(a.acertos_z4).padStart(9)}  ${num(a.erro_medio_pontos, 1).padStart(8)}`);
    }
    if (o.salvar) salvar(`backtest-${ano}.json`, { ano, opcoes: { ...opcoes, mediaInicial }, linhas });
  } else {
    console.error('Comandos: simular, backtest');
    process.exit(1);
  }
}

function salvar(nome, obj) {
  mkdirSync(join(raiz, 'resultados'), { recursive: true });
  writeFileSync(join(raiz, 'resultados', nome), `${JSON.stringify(obj, null, 1)}\n`);
  console.log(`\nSalvo em resultados/${nome}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
