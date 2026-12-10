// Simulador Brasileirão: motor Monte Carlo com Poisson.
// Funciona no navegador (index.html) e no Node 18+ (cli.mjs, testes).

export const PADRAO = {
  simulacoes: 10000,
  semente: 2026,
  peso: 10,       // jogos "virtuais" com força média somados a cada clube
  iteracoes: 30,  // passadas do ajuste de ataque e defesa
};

// Gerador pseudoaleatório com semente (mulberry32): mesma semente, mesmo resultado.
export function gerador(semente) {
  let a = semente >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sorteio de Poisson pelo método de Knuth (λ de um jogo de futebol fica abaixo de 5).
export function poisson(lambda, rnd) {
  const limite = Math.exp(-lambda);
  let k = 0;
  let p = rnd();
  while (p > limite) {
    k += 1;
    p *= rnd();
  }
  return k;
}

export function jogosAteRodada(temporada, rodada) {
  return temporada.jogos.filter((j) => j.rodada <= rodada && Number.isInteger(j.gols_casa));
}

export function jogosRestantes(temporada, rodada) {
  return temporada.jogos.filter((j) => !(j.rodada <= rodada && Number.isInteger(j.gols_casa)));
}

// Última rodada com os 10 jogos disputados (útil para temporada em andamento).
export function ultimaRodadaCompleta(temporada) {
  let ultima = 0;
  for (let r = 1; r <= temporada.rodadas; r += 1) {
    const jogos = temporada.jogos.filter((j) => j.rodada === r);
    if (jogos.length === temporada.jogos_por_rodada && jogos.every((j) => Number.isInteger(j.gols_casa))) ultima = r;
    else break;
  }
  return ultima;
}

// Classificação pelo regulamento da Série A (art. 15): pontos, vitórias, saldo, gols pró,
// confronto direto (só quando o empate é entre 2 clubes), cartões vermelhos, cartões amarelos.
// `cartoes` é opcional ({ clube: { vermelhos, amarelos } }); sem ele, o empate restante fica em ordem alfabética.
export function classificacao(clubes, jogos, cartoes) {
  const t = new Map(clubes.map((c) => [c, { time: c, P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0 }]));
  for (const j of jogos) somarJogo(t, j.casa, j.fora, j.gols_casa, j.gols_fora);
  const linhas = [...t.values()].map((l) => ({ ...l, SG: l.GP - l.GC }));
  const grupo = contarEmpates(linhas.map((l) => [l.P, l.V, l.SG, l.GP]));
  linhas.sort((a, b) => comparar(a, b, jogos, grupo, cartoes));
  return linhas.map((l, i) => ({ pos: i + 1, ...l }));
}

function contarEmpates(chaves) {
  const m = new Map();
  for (const k of chaves) m.set(k.join('|'), (m.get(k.join('|')) || 0) + 1);
  return m;
}

function somarJogo(t, casa, fora, gc, gf) {
  const a = t.get(casa);
  const b = t.get(fora);
  a.J += 1; b.J += 1;
  a.GP += gc; a.GC += gf; b.GP += gf; b.GC += gc;
  if (gc > gf) { a.V += 1; a.P += 3; b.D += 1; }
  else if (gc < gf) { b.V += 1; b.P += 3; a.D += 1; }
  else { a.E += 1; b.E += 1; a.P += 1; b.P += 1; }
}

function comparar(a, b, jogos, grupo, cartoes) {
  const doisEmpatados = grupo.get([a.P, a.V, a.SG, a.GP].join('|')) === 2;
  const ca = cartoes?.[a.time]; const cb = cartoes?.[b.time];
  return (b.P - a.P) || (b.V - a.V) || (b.SG - a.SG) || (b.GP - a.GP)
    || (doisEmpatados ? confronto(a.time, b.time, jogos) : 0)
    || (ca && cb ? (ca.vermelhos - cb.vermelhos) || (ca.amarelos - cb.amarelos) : 0)
    || a.time.localeCompare(b.time, 'pt-BR');
}

function confronto(x, y, jogos) {
  let px = 0; let py = 0; let gx = 0; let gy = 0;
  for (const j of jogos) {
    let a; let b;
    if (j.casa === x && j.fora === y) { a = j.gols_casa; b = j.gols_fora; }
    else if (j.casa === y && j.fora === x) { a = j.gols_fora; b = j.gols_casa; }
    else continue;
    gx += a; gy += b;
    if (a > b) px += 3; else if (a < b) py += 3; else { px += 1; py += 1; }
  }
  return (py - px) || (gy - gx);
}

// Ataque e defesa de cada clube pelo ajuste iterativo do modelo de Poisson
// (gols = média da liga × ataque × defesa do rival × fator de mando),
// com `peso` jogos virtuais contra um rival médio puxando cada clube para 1,00.
export function forcas(clubes, jogos, opcoes = {}) {
  const { peso = PADRAO.peso, iteracoes = PADRAO.iteracoes, mediaInicial } = opcoes;
  const n = jogos.length;
  const golsCasa = jogos.reduce((s, j) => s + j.gols_casa, 0);
  const golsFora = jogos.reduce((s, j) => s + j.gols_fora, 0);
  // No começo da temporada a média de gols da liga parte da temporada anterior (50 jogos de peso).
  // Sem temporada anterior nos dados e sem jogos, o modelo fica neutro: 1 gol para cada lado.
  const inicial = mediaInicial || { casa: 1, fora: 1 };
  const pesoLiga = mediaInicial ? 50 : (n ? 0 : 1);
  const mediaCasa = (golsCasa + pesoLiga * inicial.casa) / (n + pesoLiga);
  const mediaFora = (golsFora + pesoLiga * inicial.fora) / (n + pesoLiga);

  const ataque = new Map(clubes.map((c) => [c, 1]));
  const defesa = new Map(clubes.map((c) => [c, 1]));
  for (let it = 0; it < iteracoes; it += 1) {
    const marcados = new Map(clubes.map((c) => [c, peso * (mediaCasa + mediaFora) / 2]));
    const esperados = new Map(clubes.map((c) => [c, peso * (mediaCasa + mediaFora) / 2]));
    for (const j of jogos) {
      marcados.set(j.casa, marcados.get(j.casa) + j.gols_casa);
      marcados.set(j.fora, marcados.get(j.fora) + j.gols_fora);
      esperados.set(j.casa, esperados.get(j.casa) + mediaCasa * defesa.get(j.fora));
      esperados.set(j.fora, esperados.get(j.fora) + mediaFora * defesa.get(j.casa));
    }
    for (const c of clubes) ataque.set(c, marcados.get(c) / esperados.get(c));

    const sofridos = new Map(clubes.map((c) => [c, peso * (mediaCasa + mediaFora) / 2]));
    const espSofridos = new Map(clubes.map((c) => [c, peso * (mediaCasa + mediaFora) / 2]));
    for (const j of jogos) {
      sofridos.set(j.casa, sofridos.get(j.casa) + j.gols_fora);
      sofridos.set(j.fora, sofridos.get(j.fora) + j.gols_casa);
      espSofridos.set(j.casa, espSofridos.get(j.casa) + mediaFora * ataque.get(j.fora));
      espSofridos.set(j.fora, espSofridos.get(j.fora) + mediaCasa * ataque.get(j.casa));
    }
    for (const c of clubes) defesa.set(c, sofridos.get(c) / espSofridos.get(c));
  }
  return { mediaCasa, mediaFora, ataque, defesa };
}

export function lambdas(f, casa, fora) {
  return [
    f.mediaCasa * f.ataque.get(casa) * f.defesa.get(fora),
    f.mediaFora * f.ataque.get(fora) * f.defesa.get(casa),
  ];
}

// Média de gols por jogo de uma temporada inteira, para servir de ponto de partida da seguinte.
export function mediaDaTemporada(temporada) {
  const jogos = temporada.jogos.filter((j) => Number.isInteger(j.gols_casa));
  if (!jogos.length) return undefined;
  return {
    casa: jogos.reduce((s, j) => s + j.gols_casa, 0) / jogos.length,
    fora: jogos.reduce((s, j) => s + j.gols_fora, 0) / jogos.length,
  };
}

// Simula o resto da temporada a partir da rodada `rodada` (0 = antes da 1ª rodada).
export function simular(temporada, rodada, opcoes = {}) {
  const { simulacoes = PADRAO.simulacoes, semente = PADRAO.semente } = opcoes;
  const clubes = temporada.clubes;
  const jogados = jogosAteRodada(temporada, rodada);
  const faltam = jogosRestantes(temporada, rodada);
  const f = forcas(clubes, jogados, opcoes);
  const lam = faltam.map((j) => lambdas(f, j.casa, j.fora));
  const base = classificacao(clubes, jogados);
  const idx = new Map(clubes.map((c, i) => [c, i]));
  const n = clubes.length;
  const contagem = clubes.map(() => new Array(n).fill(0));
  const somaPontos = new Array(n).fill(0);
  const rnd = gerador(semente);

  const P = new Int32Array(n); const V = new Int32Array(n); const GP = new Int32Array(n); const GC = new Int32Array(n);
  const basePorIdx = clubes.map((c) => base.find((l) => l.time === c));
  const ordem = clubes.map((_, i) => i);
  const golsSim = new Int32Array(faltam.length * 2);
  const sorteio = new Float64Array(n);

  for (let s = 0; s < simulacoes; s += 1) {
    for (let i = 0; i < n; i += 1) {
      const b = basePorIdx[i];
      P[i] = b.P; V[i] = b.V; GP[i] = b.GP; GC[i] = b.GC;
    }
    for (let k = 0; k < faltam.length; k += 1) {
      const j = faltam[k];
      const a = idx.get(j.casa); const b = idx.get(j.fora);
      const ga = poisson(lam[k][0], rnd); const gb = poisson(lam[k][1], rnd);
      golsSim[2 * k] = ga; golsSim[2 * k + 1] = gb;
      GP[a] += ga; GC[a] += gb; GP[b] += gb; GC[b] += ga;
      if (ga > gb) { P[a] += 3; V[a] += 1; } else if (ga < gb) { P[b] += 3; V[b] += 1; } else { P[a] += 1; P[b] += 1; }
    }
    // Cartões não são simulados: empate que sobra depois do confronto direto vai para sorteio.
    for (let i = 0; i < n; i += 1) sorteio[i] = rnd();
    const grupo = contarEmpates(ordem.map((i) => [P[i], V[i], GP[i] - GC[i], GP[i]]));
    ordem.sort((x, y) => (P[y] - P[x]) || (V[y] - V[x]) || ((GP[y] - GC[y]) - (GP[x] - GC[x])) || (GP[y] - GP[x])
      || (grupo.get([P[x], V[x], GP[x] - GC[x], GP[x]].join('|')) === 2 ? desempateSimulado(clubes[x], clubes[y], jogados, faltam, golsSim) : 0)
      || (sorteio[x] - sorteio[y]));
    for (let p = 0; p < n; p += 1) {
      contagem[ordem[p]][p] += 1;
      somaPontos[ordem[p]] += P[ordem[p]];
    }
  }

  const linhas = clubes.map((c, i) => {
    const pos = contagem[i];
    const pct = (de, ate) => (100 * pos.slice(de - 1, ate).reduce((s, x) => s + x, 0)) / simulacoes;
    return {
      time: c,
      pontos_agora: basePorIdx[i].P,
      ataque: f.ataque.get(c),
      defesa: f.defesa.get(c),
      pontos_medios: somaPontos[i] / simulacoes,
      titulo: pct(1, 1),
      g4: pct(1, 4),
      g5: pct(1, 5),
      z4: pct(n - 3, n),
      posicoes: pos.map((x) => x / simulacoes),
    };
  });
  linhas.sort((a, b) => (b.pontos_medios - a.pontos_medios) || (b.titulo - a.titulo));
  return { rodada, simulacoes, semente, jogos_restantes: faltam.length, media_casa: f.mediaCasa, media_fora: f.mediaFora, linhas };
}

function desempateSimulado(x, y, jogados, faltam, golsSim) {
  let px = 0; let py = 0; let gx = 0; let gy = 0;
  const somar = (casa, fora, a, b) => {
    let mx; let my;
    if (casa === x && fora === y) { mx = a; my = b; } else if (casa === y && fora === x) { mx = b; my = a; } else return;
    gx += mx; gy += my;
    if (mx > my) px += 3; else if (mx < my) py += 3; else { px += 1; py += 1; }
  };
  for (const j of jogados) somar(j.casa, j.fora, j.gols_casa, j.gols_fora);
  for (let k = 0; k < faltam.length; k += 1) somar(faltam[k].casa, faltam[k].fora, golsSim[2 * k], golsSim[2 * k + 1]);
  return (py - px) || (gy - gx);
}

// Compara o prognóstico com a classificação final real.
// Brier: média de (probabilidade − resultado)², 0 é perfeito; chutar 1/20 para todos dá 0,0475 no título.
export function avaliar(resultado, final) {
  const posReal = new Map(final.map((l) => [l.time, l.pos]));
  const n = final.length;
  let brierTitulo = 0; let brierZ4 = 0; let erroPontos = 0;
  const real = new Map(final.map((l) => [l.time, l]));
  for (const l of resultado.linhas) {
    const p = posReal.get(l.time);
    brierTitulo += (l.titulo / 100 - (p === 1 ? 1 : 0)) ** 2;
    brierZ4 += (l.z4 / 100 - (p > n - 4 ? 1 : 0)) ** 2;
    erroPontos += Math.abs(l.pontos_medios - real.get(l.time).P);
  }
  const campeao = final.find((l) => l.pos === 1).time;
  const caiu = final.filter((l) => l.pos > n - 4).map((l) => l.time);
  const top4Previsto = [...resultado.linhas].sort((a, b) => b.g4 - a.g4).slice(0, 4).map((l) => l.time);
  const z4Previsto = [...resultado.linhas].sort((a, b) => b.z4 - a.z4).slice(0, 4).map((l) => l.time);
  return {
    rodada: resultado.rodada,
    campeao,
    chance_campeao: resultado.linhas.find((l) => l.time === campeao).titulo,
    favorito: [...resultado.linhas].sort((a, b) => b.titulo - a.titulo)[0].time,
    brier_titulo: brierTitulo / n,
    brier_z4: brierZ4 / n,
    erro_medio_pontos: erroPontos / n,
    acertos_g4: top4Previsto.filter((t) => (posReal.get(t) <= 4)).length,
    acertos_z4: z4Previsto.filter((t) => caiu.includes(t)).length,
  };
}
