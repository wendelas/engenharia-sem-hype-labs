import type { Document } from 'mongodb';
import type { FieldGroup, QueryToken } from './query.js';

export const PEOPLE_INDEX = 'pessoas_search_v1';
export const UNITS_INDEX = 'unidades_search_v1';

// Elegibilidade dentro do Search: vale para o pre-flight e para a busca.
export const ELIGIBLE: Document = { equals: { path: 'visivel', value: true } };

const boost = (value: number) => ({ boost: { value } });

// ÚNICO construtor de cláusulas, compartilhado pelo pre-flight e pela busca.
export function clauseFor(token: QueryToken, group: FieldGroup): Document {
  const q = token.value;
  switch (group) {
    case 'codigo':
      return token.cls === 'codigoCompleto'
        ? { equals: { path: 'codigo', value: q, score: boost(5) } }
        : { autocomplete: { path: 'codigo', query: q, score: boost(2) } };
    case 'nome':
      return {
        text: {
          path: ['nome', 'nomeSocial'],
          query: q,
          fuzzy: { maxEdits: q.length <= 4 ? 1 : 2, prefixLength: 2, maxExpansions: 25 },
          score: boost(3),
        },
      };
    case 'cargo':
      return { text: { path: 'cargo', query: q, score: boost(1) } };
    case 'unidadeSigla':
      return { text: { path: 'unidade.sigla', query: q, score: boost(2) } };
    case 'unidadeNome':
      return { text: { path: 'unidade.nome', query: q, score: boost(1.5) } };
    case 'unidadeCodigo':
      return { equals: { path: 'unidade.codigo', value: q, score: boost(2) } };
    case 'email':
      return { equals: { path: 'emails', value: q, score: boost(5) } };
    case 'telefone':
      return { equals: { path: 'telefonesE164', value: q, score: boost(5) } };
    case 'competencias':
      return { text: { path: 'competencias', query: q, score: boost(0.8) } };
  }
}
