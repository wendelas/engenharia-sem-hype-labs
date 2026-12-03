import type { Document } from 'mongodb';
import { ALLOWED, type FieldGroup, type QueryToken } from './query.js';
import { clauseFor, ELIGIBLE, PEOPLE_INDEX } from './clauses.js';

export type GroupMap = Map<string, FieldGroup[]>; // chave = token.value

// Só o que o pre-flight usa da coleção: facilita testar com um dublê em memória.
export interface Aggregatable {
  aggregate(pipeline: Document[]): { toArray(): Promise<Document[]> };
}

export interface PreflightOptions {
  countType?: 'lowerBound' | 'total';
  concurrency?: number;
}

export interface PreflightResult {
  groups: GroupMap;
  probes: number; // quantas consultas $searchMeta foram feitas
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

// Variante sem pre-flight: todo grupo permitido pela classe entra na query.
export function allAllowedGroups(tokens: QueryToken[]): GroupMap {
  return new Map(tokens.map((t) => [t.value, [...ALLOWED[t.cls]]]));
}

export async function detectGroups(
  people: Aggregatable,
  tokens: QueryToken[],
  { countType = 'lowerBound', concurrency = 4 }: PreflightOptions = {},
): Promise<PreflightResult> {
  const groups: GroupMap = new Map();
  const probes: { token: QueryToken; group: FieldGroup }[] = [];

  for (const token of tokens) {
    const allowed = ALLOWED[token.cls];
    // Um único grupo possível: não há o que desambiguar, a busca final decide.
    if (allowed.length === 1) groups.set(token.value, [...allowed]);
    else allowed.forEach((group) => probes.push({ token, group }));
  }

  const count = countType === 'total'
    ? { type: 'total' }
    : { type: 'lowerBound', threshold: 1 }; // existência, não contagem

  const hits = await mapLimit(probes, concurrency, async ({ token, group }) => {
    const [res] = await people.aggregate([
      {
        $searchMeta: {
          index: PEOPLE_INDEX,
          compound: { must: [clauseFor(token, group)], filter: [ELIGIBLE] },
          count,
        },
      },
    ]).toArray();
    // O campo de resposta muda com o tipo de contagem.
    const n = countType === 'total' ? res?.count?.total : res?.count?.lowerBound;
    return { token, group, hit: Number(n ?? 0) > 0 };
  });

  for (const { token, group, hit } of hits) {
    if (!hit) continue;
    groups.set(token.value, [...(groups.get(token.value) ?? []), group]);
  }
  return { groups, probes: probes.length };
}
