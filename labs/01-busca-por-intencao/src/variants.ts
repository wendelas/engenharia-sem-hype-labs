// Variantes do experimento convivem no mesmo código, não em branches:
// o benchmark alterna variantes na mesma rodada, sobre o mesmo corpus e o mesmo índice.
export interface Variant {
  id: string;
  descricao: string;
  preflight: boolean;                // false = todos os grupos permitidos entram direto na query
  countType: 'lowerBound' | 'total'; // como o pre-flight pergunta "existe?"
  candidatePool: number | null;      // top-K antes do reranking; null = sem limite
  limit: number;
}

export const VARIANTS = {
  planner: {
    id: 'planner',
    descricao: 'Pre-flight com lowerBound, top-K 200',
    preflight: true, countType: 'lowerBound', candidatePool: 200, limit: 30,
  },
  'planner-total': {
    id: 'planner-total',
    descricao: 'Pre-flight com contagem exata (total)',
    preflight: true, countType: 'total', candidatePool: 200, limit: 30,
  },
  'planner-sem-pool': {
    id: 'planner-sem-pool',
    descricao: 'Pre-flight sem top-K antes do reranking',
    preflight: true, countType: 'lowerBound', candidatePool: null, limit: 30,
  },
  direct: {
    id: 'direct',
    descricao: 'Sem pre-flight: uma query composta com todos os grupos permitidos',
    preflight: false, countType: 'lowerBound', candidatePool: 200, limit: 30,
  },
} satisfies Record<string, Variant>;

export type VariantId = keyof typeof VARIANTS;

export function getVariant(id: string | undefined): Variant {
  if (id && id in VARIANTS) return VARIANTS[id as VariantId];
  return VARIANTS.planner;
}
