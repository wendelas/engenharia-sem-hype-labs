import { pathToFileURL } from 'node:url';
import { MongoClient, type Collection, type Document } from 'mongodb';
import { PEOPLE_INDEX, UNITS_INDEX } from './clauses.js';

const foldingAnalyzer = {
  name: 'pt_folding',
  tokenizer: { type: 'standard' },
  tokenFilters: [{ type: 'lowercase' }, { type: 'icuFolding' }],
};

export const peopleIndex: Document = {
  analyzer: 'pt_folding',
  searchAnalyzer: 'pt_folding',
  analyzers: [foldingAnalyzer],
  mappings: {
    dynamic: false,
    fields: {
      visivel: { type: 'boolean' },
      codigo: [
        { type: 'token' },
        { type: 'autocomplete', tokenization: 'edgeGram', minGrams: 2, maxGrams: 8 },
      ],
      nome: { type: 'string' },
      nomeSocial: { type: 'string' },
      cargo: { type: 'string' },
      competencias: { type: 'string' },
      emails: { type: 'token' },
      telefonesE164: { type: 'token' },
      unidade: {
        type: 'document',
        fields: {
          codigo: { type: 'token' },
          sigla: { type: 'string' },
          nome: { type: 'string' },
        },
      },
    },
  },
  // Campos mínimos para filtrar e ranquear antes da hidratação.
  storedSource: { include: ['visivel', 'codigo', 'nome', 'cargo', 'unidade.codigo', 'unidade.sigla'] },
};

export const unitsIndex: Document = {
  analyzer: 'pt_folding',
  searchAnalyzer: 'pt_folding',
  analyzers: [foldingAnalyzer],
  mappings: {
    dynamic: false,
    fields: {
      visivel: { type: 'boolean' },
      codigo: { type: 'token' },
      sigla: { type: 'string' },
      nome: { type: 'string' },
    },
  },
};

async function ensureIndex(col: Collection<Document>, name: string, definition: Document) {
  // A versão faz parte do nome (pessoas_search_v1): mudou a definição, muda o nome.
  // Assim a query e o índice evoluem juntos e o índice antigo segue servindo até o novo ficar pronto.
  const [current] = await col.listSearchIndexes(name).toArray();
  if (!current) await col.createSearchIndex({ name, type: 'search', definition });

  // Criar não é estar pronto: espera o índice ficar consultável.
  for (let i = 0; i < 120; i++) {
    const [idx] = (await col.listSearchIndexes(name).toArray()) as Document[];
    if (idx?.queryable === true) return; // a forma da saída varia entre Atlas e autogerenciado
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Índice ${name} não ficou consultável a tempo`);
}

export async function main(uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/?directConnection=true') {
  const client = await MongoClient.connect(uri);
  try {
    const db = client.db(process.env.MONGODB_DB ?? 'aurora');
    await ensureIndex(db.collection('pessoas'), PEOPLE_INDEX, peopleIndex);
    await ensureIndex(db.collection('unidades'), UNITS_INDEX, unitsIndex);
    console.log('Índices prontos.');
  } finally {
    await client.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
