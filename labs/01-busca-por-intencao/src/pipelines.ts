import type { Document, ObjectId } from 'mongodb';
import type { QueryToken } from './query.js';
import type { GroupMap } from './preflight.js';
import { clauseFor, ELIGIBLE, PEOPLE_INDEX, UNITS_INDEX } from './clauses.js';

export interface RequesterContext {
  unidadeCodigo: string;   // unidade de quem busca
  colegasIds: ObjectId[];  // pessoas do mesmo time, obtidas uma vez por requisição
}

export interface PipelineOptions {
  candidatePool: number | null; // top-K textual antes do reranking; null = sem limite
  limit: number;         // tamanho da resposta
}

export function buildPeoplePipeline(
  tokens: QueryToken[],
  groups: GroupMap,
  ctx: RequesterContext,
  opts: PipelineOptions,
): Document[] {
  // AND entre tokens confirmados, OR entre os campos de cada token.
  const must = tokens
    .filter((t) => (groups.get(t.value) ?? []).length > 0)
    .map((t) => ({
      compound: {
        should: groups.get(t.value)!.map((g) => clauseFor(t, g)),
        minimumShouldMatch: 1,
      },
    }));

  return [
    {
      $search: {
        index: PEOPLE_INDEX,
        compound: { must, filter: [ELIGIBLE] },
        returnStoredSource: true, // trabalha com campos mínimos do índice
      },
    },
    ...(opts.candidatePool === null ? [] : [{ $limit: opts.candidatePool }]),
    { $addFields: { _score: { $meta: 'searchScore' } } },
    {
      $addFields: {
        _fUnidade: { $cond: [{ $eq: ['$unidade.codigo', ctx.unidadeCodigo] }, 1.2, 1] },
        _fTime: { $cond: [{ $in: ['$_id', ctx.colegasIds] }, 1.3, 1] },
      },
    },
    { $addFields: { _scoreFinal: { $multiply: ['$_score', '$_fUnidade', '$_fTime'] } } },
    { $sort: { _scoreFinal: -1, _id: 1 } },
    { $limit: opts.limit },
    // Hidratação tardia: só os vencedores buscam o documento completo.
    { $lookup: { from: 'pessoas', localField: '_id', foreignField: '_id', as: '_doc' } },
    { $unwind: '$_doc' },                 // documento removido sai do resultado
    { $match: { '_doc.visivel': true } }, // revalida com o dado mais recente
    {
      $replaceWith: {
        $mergeObjects: ['$_doc', { _score: '$_score', _scoreFinal: '$_scoreFinal' }],
      },
    },
  ];
}

// Unidades têm índice e pipeline próprios: não dependem do pre-flight de pessoas.
export function buildUnitsPipeline(tokens: QueryToken[], limit: number): Document[] {
  const must = tokens.map((t) => ({
    compound: {
      should: [
        { text: { path: ['sigla', 'nome'], query: t.value } },
        { equals: { path: 'codigo', value: t.value } },
      ],
      minimumShouldMatch: 1,
    },
  }));
  return [
    { $search: { index: UNITS_INDEX, compound: { must, filter: [ELIGIBLE] } } },
    { $limit: limit },
    { $addFields: { _score: { $meta: 'searchScore' } } },
  ];
}
