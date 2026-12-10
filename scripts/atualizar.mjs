#!/usr/bin/env node
// Baixa uma temporada da Série A do openfootball/football.json e grava em data/serie-a-<ano>.json.
// Uso: node scripts/atualizar.mjs --ano 2027 [--saida caminho.json] [--arquivo br.1.json local]
// Jogos ainda sem placar entram com gols null e o simulador os sorteia.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');

// Nomes do openfootball para os nomes curtos usados no simulador.
export const NOMES = {
  'CA Mineiro': 'Atlético-MG', 'SE Palmeiras': 'Palmeiras', 'Botafogo FR': 'Botafogo', 'CA Paranaense': 'Athletico-PR',
  'CR Flamengo': 'Flamengo', 'CR Vasco da Gama': 'Vasco', 'Chapecoense AF': 'Chapecoense', 'Clube do Remo': 'Remo',
  'Coritiba FBC': 'Coritiba', 'Cruzeiro EC': 'Cruzeiro', 'EC Bahia': 'Bahia', 'EC Vitória': 'Vitória',
  'Fluminense FC': 'Fluminense', 'Grêmio FBPA': 'Grêmio', 'Mirassol FC': 'Mirassol', 'RB Bragantino': 'Bragantino',
  'SC Corinthians Paulista': 'Corinthians', 'SC Internacional': 'Internacional', 'Santos FC': 'Santos',
  'São Paulo FC': 'São Paulo', 'Ceará SC': 'Ceará', 'EC Juventude': 'Juventude', 'Fortaleza EC': 'Fortaleza',
  'SC Recife': 'Sport', 'Sport Recife': 'Sport', 'Grêmio Novorizontino': 'Novorizontino', 'Vila Nova FC': 'Vila Nova',
  'Criciúma EC': 'Criciúma', 'AC Goianiense': 'Atlético-GO', 'Atlético Goianiense': 'Atlético-GO', 'Cuiabá EC': 'Cuiabá',
  'Goiás EC': 'Goiás', 'América FC': 'América-MG', 'Avaí FC': 'Avaí', 'Coritiba FC': 'Coritiba',
};

function placar(m) {
  const s = m.score;
  if (Array.isArray(s)) return s;
  if (s && Array.isArray(s.ft)) return s.ft;
  return null;
}

export function converter(ano, bruto) {
  const desconhecidos = new Set();
  const nome = (n) => { if (!NOMES[n]) desconhecidos.add(n); return NOMES[n] || n; };
  const jogos = bruto.matches.map((m) => {
    const ft = placar(m);
    return {
      rodada: Number(String(m.round).replace(/\D+/g, '')),
      data: m.date,
      casa: nome(m.team1),
      fora: nome(m.team2),
      gols_casa: ft ? ft[0] : null,
      gols_fora: ft ? ft[1] : null,
      fonte: 'openfootball',
    };
  }).sort((a, b) => (a.rodada - b.rodada) || a.data.localeCompare(b.data) || a.casa.localeCompare(b.casa));
  return {
    temporada: {
      temporada: ano,
      competicao: 'Campeonato Brasileiro Série A',
      clubes: [...new Set(jogos.map((j) => j.casa))].sort(),
      jogos_por_rodada: 10,
      rodadas: 38,
      fontes: { openfootball: `https://github.com/openfootball/football.json (${ano}/br.1.json, CC0-1.0)` },
      jogos,
    },
    desconhecidos: [...desconhecidos],
  };
}

async function main() {
  const o = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
  const ano = Number(o.ano);
  if (!ano) { console.error('Informe --ano, por exemplo: node scripts/atualizar.mjs --ano 2027'); process.exit(1); }

  let bruto;
  if (o.arquivo) bruto = JSON.parse(readFileSync(o.arquivo, 'utf8'));
  else {
    const url = `https://raw.githubusercontent.com/openfootball/football.json/master/${ano}/br.1.json`;
    const r = await fetch(url);
    if (r.status === 404) { console.log(`O openfootball ainda não publicou ${ano}/br.1.json. Nada foi alterado.`); return; }
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    bruto = await r.json();
  }
  const { temporada, desconhecidos } = converter(ano, bruto);
  if (desconhecidos.length) console.log(`Nomes sem tradução em NOMES (ficaram como no openfootball): ${desconhecidos.join(', ')}`);

  const arquivo = `serie-a-${ano}.json`;
  const saida = o.saida || join(raiz, 'data', arquivo);
  writeFileSync(saida, `${JSON.stringify(temporada, null, 1)}\n`);
  const comPlacar = temporada.jogos.filter((j) => j.gols_casa !== null).length;
  console.log(`${saida}: ${temporada.jogos.length} jogos, ${comPlacar} com placar, ${temporada.clubes.length} clubes`);

  if (!o.saida) {
    const lista = join(raiz, 'data', 'temporadas.json');
    const t = existsSync(lista) ? JSON.parse(readFileSync(lista, 'utf8')) : { temporadas: [] };
    if (!t.temporadas.some((x) => x.ano === ano)) {
      t.temporadas.push({ ano, arquivo });
      t.temporadas.sort((x, y) => y.ano - x.ano);
      writeFileSync(lista, `${JSON.stringify(t, null, 2)}\n`);
      console.log(`Temporada ${ano} adicionada a data/temporadas.json`);
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(e.message); process.exit(1); });
