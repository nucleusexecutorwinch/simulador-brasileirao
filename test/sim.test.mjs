import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregar } from '../cli.mjs';
import { classificacao, gerador, poisson, simular, ultimaRodadaCompleta, forcas, jogosAteRodada } from '../sim.js';

for (const ano of [2025, 2026]) {
  test(`${ano}: 380 jogos, cada confronto uma vez em casa e uma fora`, () => {
    const { temporada } = carregar(ano);
    assert.equal(temporada.jogos.length, 380);
    assert.equal(temporada.clubes.length, 20);
    const pares = new Set(temporada.jogos.map((j) => `${j.casa}|${j.fora}`));
    assert.equal(pares.size, 380);
    for (let r = 1; r <= 38; r += 1) assert.equal(temporada.jogos.filter((j) => j.rodada === r).length, 10);
    assert.equal(ultimaRodadaCompleta(temporada), 38);
  });

  test(`${ano}: a classificação calculada dos placares é igual à tabela final da CBF`, () => {
    const { temporada, final } = carregar(ano);
    const cartoes = Object.fromEntries(final.map((l) => [l.time, { vermelhos: l.cartoes_vermelhos, amarelos: l.cartoes_amarelos }]));
    const nossa = classificacao(temporada.clubes, temporada.jogos, cartoes);
    for (const l of final) {
      const x = nossa.find((n) => n.time === l.time);
      assert.deepEqual([x.pos, x.P, x.J, x.V, x.E, x.D, x.GP, x.GC], [l.pos, l.P, l.J, l.V, l.E, l.D, l.GP, l.GC], l.time);
    }
  });

  test(`${ano}: após a rodada 38 não sobra sorteio e o campeão real tem 100%`, () => {
    const { temporada, mediaInicial, final } = carregar(ano);
    const r = simular(temporada, 38, { simulacoes: 200, mediaInicial });
    assert.equal(r.jogos_restantes, 0);
    const campeao = final.find((l) => l.pos === 1).time;
    assert.equal(r.linhas.find((l) => l.time === campeao).titulo, 100);
    for (const l of final.filter((x) => x.pos > 16)) assert.equal(r.linhas.find((x) => x.time === l.time).z4, 100);
  });
}

test('2026: 277 placares do openfootball e 103 da CBF', () => {
  const { temporada } = carregar(2026);
  const n = (f) => temporada.jogos.filter((j) => j.fonte === f).length;
  assert.equal(n('openfootball'), 277);
  assert.equal(n('cbf'), 103);
  assert.ok(temporada.jogos.filter((j) => j.fonte === 'cbf').every((j) => j.sumula?.startsWith('https://conteudo.cbf.com.br/sumulas/2026/')));
});

test('2026: Mirassol e Grêmio empatam em tudo até o confronto direto e se separam nos amarelos (96 x 97)', () => {
  const { temporada, final } = carregar(2026);
  const sem = classificacao(temporada.clubes, temporada.jogos);
  const m = sem.find((l) => l.time === 'Mirassol'); const g = sem.find((l) => l.time === 'Grêmio');
  assert.deepEqual([m.P, m.V, m.SG, m.GP], [g.P, g.V, g.SG, g.GP]);
  const cartoes = Object.fromEntries(final.map((l) => [l.time, { vermelhos: l.cartoes_vermelhos, amarelos: l.cartoes_amarelos }]));
  const com = classificacao(temporada.clubes, temporada.jogos, cartoes);
  assert.equal(com.find((l) => l.time === 'Mirassol').pos, 15);
  assert.equal(com.find((l) => l.time === 'Grêmio').pos, 16);
});

test('sorteio de Poisson tem média próxima de λ', () => {
  const rnd = gerador(7);
  for (const lambda of [0.6, 1.3, 2.5]) {
    let s = 0;
    for (let i = 0; i < 200000; i += 1) s += poisson(lambda, rnd);
    assert.ok(Math.abs(s / 200000 - lambda) < 0.01, `λ=${lambda} média=${s / 200000}`);
  }
});

test('mesma semente, mesmo resultado; semente diferente, resultado diferente', () => {
  const { temporada, mediaInicial } = carregar(2026);
  const a = simular(temporada, 19, { simulacoes: 2000, semente: 1, mediaInicial });
  const b = simular(temporada, 19, { simulacoes: 2000, semente: 1, mediaInicial });
  const c = simular(temporada, 19, { simulacoes: 2000, semente: 2, mediaInicial });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.linhas.map((l) => l.titulo), c.linhas.map((l) => l.titulo));
});

test('probabilidades somam 100% por posição e 400% no G4 e no Z4', () => {
  const { temporada, mediaInicial } = carregar(2026);
  const r = simular(temporada, 10, { simulacoes: 3000, mediaInicial });
  const soma = (k) => r.linhas.reduce((s, l) => s + l[k], 0);
  assert.ok(Math.abs(soma('titulo') - 100) < 1e-9);
  assert.ok(Math.abs(soma('g4') - 400) < 1e-9);
  assert.ok(Math.abs(soma('z4') - 400) < 1e-9);
});

test('ajuste de forças reproduz os gols marcados quando o peso é zero', () => {
  const { temporada, mediaInicial } = carregar(2026);
  const jogos = jogosAteRodada(temporada, 38);
  const f = forcas(temporada.clubes, jogos, { peso: 0, iteracoes: 200, mediaInicial });
  for (const c of temporada.clubes) {
    let esperado = 0; let real = 0;
    for (const j of jogos) {
      if (j.casa === c) { esperado += f.mediaCasa * f.ataque.get(c) * f.defesa.get(j.fora); real += j.gols_casa; }
      if (j.fora === c) { esperado += f.mediaFora * f.ataque.get(c) * f.defesa.get(j.casa); real += j.gols_fora; }
    }
    assert.ok(Math.abs(esperado - real) < 1e-6, `${c}: ${esperado} x ${real}`);
  }
});

test('temporada em andamento: jogos sem placar são sorteados e a última rodada completa é detectada', () => {
  const { temporada, mediaInicial } = carregar(2026);
  const parcial = { ...temporada, jogos: temporada.jogos.map((j) => (j.rodada > 28 || (j.rodada === 21 && j.fonte === 'cbf') ? { ...j, gols_casa: null, gols_fora: null } : j)) };
  assert.equal(ultimaRodadaCompleta(parcial), 20);
  const r = simular(parcial, 38, { simulacoes: 500, mediaInicial });
  assert.equal(r.jogos_restantes, 103);
});
