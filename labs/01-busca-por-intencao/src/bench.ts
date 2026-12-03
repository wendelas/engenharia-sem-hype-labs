// Benchmark de laboratório: mesmas consultas, variantes alternadas na mesma rodada.
// Uso: npm run bench -- --rounds 20 --variants planner,direct
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { arch, cpus, platform, totalmem } from 'node:os';
import { MongoClient, type ObjectId } from 'mongodb';
import { search } from './search.js';
import { VARIANTS, type VariantId } from './variants.js';

interface BenchQuery { classe: string; q: string }
interface Sample { variante: string; classe: string; ms: number; probes: number; pessoas: number; erro?: string }

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const rank = Math.ceil((p / 100) * sorted.length) - 1; // nearest-rank
  return sorted[Math.min(Math.max(rank, 0), sorted.length - 1)];
}

const rounds = Number(arg('rounds', '20'));
const warmup = Number(arg('warmup', '2'));
const variantIds = arg('variants', Object.keys(VARIANTS).join(',')).split(',') as VariantId[];
const queries: BenchQuery[] = JSON.parse(await readFile(arg('queries', 'bench/queries.json'), 'utf8'));

const uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/?directConnection=true';
const client = await MongoClient.connect(uri);
const db = client.db(process.env.MONGODB_DB ?? 'aurora');
const ctx = { unidadeCodigo: '0420', colegasIds: [] as ObjectId[] };
const samples: Sample[] = [];

for (let r = 0; r < warmup + rounds; r++) {
  // Rotaciona a ordem das variantes a cada rodada para reduzir viés temporal.
  const order = variantIds.map((_, i) => variantIds[(i + r) % variantIds.length]);
  for (const q of queries) {
    for (const id of order) {
      const variant = VARIANTS[id];
      const t = performance.now();
      try {
        const res = await search(db, q.q, ctx, variant);
        if (r >= warmup) {
          samples.push({
            variante: id, classe: q.classe, ms: performance.now() - t,
            probes: res.diagnostico.probes, pessoas: res.pessoas.length,
          });
        }
      } catch (err) {
        if (r >= warmup) {
          samples.push({ variante: id, classe: q.classe, ms: performance.now() - t, probes: 0, pessoas: 0, erro: String(err) });
        }
      }
    }
  }
}

const summary: Record<string, unknown>[] = [];
for (const id of variantIds) {
  for (const classe of [...new Set(queries.map((q) => q.classe))]) {
    const s = samples.filter((x) => x.variante === id && x.classe === classe);
    const ok = s.filter((x) => !x.erro).map((x) => x.ms).sort((a, b) => a - b);
    summary.push({
      variante: id, classe, n: s.length, erros: s.length - ok.length,
      p50: percentile(ok, 50), p95: percentile(ok, 95), p99: percentile(ok, 99),
      probesMedio: s.reduce((a, x) => a + x.probes, 0) / Math.max(s.length, 1),
    });
  }
}

const manifest = {
  data: new Date().toISOString(),
  node: process.version, platform: platform(), arch: arch(),
  cpus: cpus().length, memGB: Math.round(totalmem() / 2 ** 30),
  driver: JSON.parse(await readFile('node_modules/mongodb/package.json', 'utf8').catch(() => '{}')).version ?? 'ver package-lock',
  servidor: (await db.admin().command({ buildInfo: 1 })).version,
  documentos: { pessoas: await db.collection('pessoas').countDocuments(), unidades: await db.collection('unidades').countDocuments() },
  rounds, warmup, variantes: variantIds, consultas: queries.length,
  aviso: 'Latência de cliente no mesmo host. Não comparar com produção sem registrar topologia e recursos.',
};

await mkdir('results', { recursive: true });
const file = `results/bench-${manifest.data.replace(/[:.]/g, '-')}.json`;
await writeFile(file, JSON.stringify({ manifest, summary, samples }, null, 2));
console.table(summary);
console.log(`Resultado completo: ${file}`);
await client.close();
