import type { Db, Document } from 'mongodb';
import { tokenize } from './query.js';
import { allAllowedGroups, detectGroups } from './preflight.js';
import { buildPeoplePipeline, buildUnitsPipeline, type RequesterContext } from './pipelines.js';
import { VARIANTS, type Variant } from './variants.js';

export interface SearchResult {
  pessoas: Document[];
  unidades: Document[];
  termosIgnorados: string[]; // relaxamento explícito, nunca silencioso
  truncada: boolean;
  diagnostico: {             // sem texto da consulta: só contagens e classes
    variante: string;
    classes: string[];
    probes: number;
    ms: { preflight: number; pessoas: number; total: number };
  };
}

export async function search(
  db: Db,
  input: string,
  ctx: RequesterContext,
  variant: Variant = VARIANTS.planner,
): Promise<SearchResult> {
  const t0 = performance.now();
  const { tokens, truncated } = tokenize(input);
  const classes = tokens.map((t) => t.cls);
  if (tokens.length === 0) {
    return {
      pessoas: [], unidades: [], termosIgnorados: [], truncada: false,
      diagnostico: { variante: variant.id, classes, probes: 0, ms: { preflight: 0, pessoas: 0, total: 0 } },
    };
  }

  const people = db.collection('pessoas');
  const units = db.collection('unidades');

  // Unidades começam em paralelo: não esperam a evidência do índice de pessoas.
  const unitsPromise = units.aggregate(buildUnitsPipeline(tokens, 10)).toArray();

  const t1 = performance.now();
  const { groups, probes } = variant.preflight
    ? await detectGroups(people, tokens, { countType: variant.countType })
    : { groups: allAllowedGroups(tokens), probes: 0 };
  const t2 = performance.now();

  const ignored = tokens.filter((t) => (groups.get(t.value) ?? []).length === 0);
  const usable = tokens.length - ignored.length;

  const pessoas = usable === 0
    ? []
    : await people.aggregate(buildPeoplePipeline(tokens, groups, ctx, variant)).toArray();
  const t3 = performance.now();

  const unidades = await unitsPromise;
  return {
    pessoas,
    unidades,
    termosIgnorados: ignored.map((t) => t.raw),
    truncada: truncated,
    diagnostico: {
      variante: variant.id,
      classes,
      probes,
      ms: { preflight: t2 - t1, pessoas: t3 - t2, total: performance.now() - t0 },
    },
  };
}
