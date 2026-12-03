import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
import { search } from './search.js';
import { getVariant } from './variants.js';

const client = await MongoClient.connect(
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/?directConnection=true',
);
const db = client.db(process.env.MONGODB_DB ?? 'aurora');
const app = express();

app.get('/search', async (req, res) => {
  const q = String(req.query.q ?? '');
  const variant = getVariant(String(req.query.variant ?? ''));
  // Em produção, o contexto vem da sessão autenticada, nunca do cliente.
  const ctx = { unidadeCodigo: '0420', colegasIds: [] as ObjectId[] };
  try {
    const result = await search(db, q, ctx, variant);
    res.set('Server-Timing', `search;dur=${result.diagnostico.ms.total.toFixed(1)}`);
    res.json(result);
  } catch (err) {
    // Falha não é "nenhum resultado".
    console.error(err);
    res.status(503).json({ erro: 'busca_indisponivel' });
  }
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`http://localhost:${port}/search?q=marina%20plat`));
