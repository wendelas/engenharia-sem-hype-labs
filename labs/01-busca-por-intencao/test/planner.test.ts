import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Document } from 'mongodb';
import { tokenize } from '../src/query.js';
import { detectGroups, type Aggregatable } from '../src/preflight.js';
import { buildPeoplePipeline, buildUnitsPipeline } from '../src/pipelines.js';
import { ELIGIBLE } from '../src/clauses.js';
import { VARIANTS } from '../src/variants.js';

// Dublê: responde $searchMeta conforme uma função e registra as chamadas.
function fakePeople(hit: (searchMeta: Document) => boolean) {
  const calls: Document[] = [];
  const col: Aggregatable = {
    aggregate: (pipeline) => ({
      toArray: async () => {
        const sm = pipeline[0].$searchMeta;
        calls.push(sm);
        const n = hit(sm) ? 1 : 0;
        return [{ count: sm.count.type === 'total' ? { total: n } : { lowerBound: n } }];
      },
    }),
  };
  return { col, calls };
}

const clauseText = (sm: Document) => JSON.stringify(sm.compound.must[0]);

test('identificadores não geram probes; texto gera um probe por grupo permitido', async () => {
  const { col, calls } = fakePeople(() => false);
  const { tokens } = tokenize('F1234567 ana@example.invalid marina');
  const { probes } = await detectGroups(col, tokens);
  assert.equal(probes, 5);
  assert.equal(calls.length, 5);
});

test('probe usa lowerBound e o mesmo filtro de elegibilidade da busca', async () => {
  const { col, calls } = fakePeople(() => true);
  await detectGroups(col, tokenize('marina').tokens);
  for (const sm of calls) {
    assert.deepEqual(sm.count, { type: 'lowerBound', threshold: 1 });
    assert.deepEqual(sm.compound.filter, [ELIGIBLE]);
  }
});

test('contagem total lê count.total, não count.lowerBound', async () => {
  const { col } = fakePeople((sm) => clauseText(sm).includes('"nome"'));
  const { groups } = await detectGroups(col, tokenize('marina').tokens, { countType: 'total' });
  assert.deepEqual(groups.get('marina'), ['nome']);
});

test('token sem evidência fica fora do must', async () => {
  const { col } = fakePeople((sm) => clauseText(sm).includes('"marina"') && clauseText(sm).includes('"nome"'));
  const { tokens } = tokenize('marina zxqv');
  const { groups } = await detectGroups(col, tokens);
  const pipeline = buildPeoplePipeline(tokens, groups, { unidadeCodigo: '0420', colegasIds: [] }, VARIANTS.planner);
  assert.equal(pipeline[0].$search.compound.must.length, 1);
});

test('pipeline: filtro no Search, top-K antes do contexto, hidratação depois do limite, revalidação', () => {
  const { tokens } = tokenize('marina');
  const groups = new Map([['marina', ['nome' as const]]]);
  const p = buildPeoplePipeline(tokens, groups, { unidadeCodigo: '0420', colegasIds: [] }, VARIANTS.planner);
  const idx = (pred: (s: Document) => boolean) => p.findIndex(pred);
  assert.deepEqual(p[0].$search.compound.filter, [ELIGIBLE]);
  assert.equal(p[1].$limit, 200);
  const limit30 = idx((s) => s.$limit === 30);
  assert.ok(idx((s) => s.$lookup?.from === 'pessoas') > limit30);
  assert.ok(idx((s) => s.$match?.['_doc.visivel'] === true) > limit30);
});

test('variante sem pool não limita candidatos antes do reranking', () => {
  const { tokens } = tokenize('marina');
  const groups = new Map([['marina', ['nome' as const]]]);
  const p = buildPeoplePipeline(tokens, groups, { unidadeCodigo: '0420', colegasIds: [] }, VARIANTS['planner-sem-pool']);
  assert.equal(p.filter((s) => '$limit' in s).length, 1);
});

test('unidades usam índice próprio e filtro de elegibilidade', () => {
  const p = buildUnitsPipeline(tokenize('laboratorio').tokens, 10);
  assert.equal(p[0].$search.index, 'unidades_search_v1');
  assert.deepEqual(p[0].$search.compound.filter, [ELIGIBLE]);
});

test('autocomplete usa um único path (contrato do operador)', async () => {
  const { tokens } = tokenize('F123');
  const groups = new Map([['F123', ['codigo' as const]]]);
  const p = buildPeoplePipeline(tokens, groups, { unidadeCodigo: '0420', colegasIds: [] }, VARIANTS.planner);
  const clause = p[0].$search.compound.must[0].compound.should[0];
  assert.equal(typeof clause.autocomplete.path, 'string');
});
