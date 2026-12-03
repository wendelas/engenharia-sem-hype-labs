import { MongoClient } from 'mongodb';

const client = await MongoClient.connect(
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/?directConnection=true',
);
const db = client.db(process.env.MONGODB_DB ?? 'aurora');

// Idempotente: recria o corpus sintético do zero.
await db.collection('unidades').deleteMany({});
await db.collection('pessoas').deleteMany({});

await db.collection('unidades').insertMany([
  { codigo: '0420', sigla: 'PLAT', nome: 'Plataforma de Dados', visivel: true },
  { codigo: '0815', sigla: 'SEG', nome: 'Segurança da Informação', visivel: true },
  { codigo: '0999', sigla: 'LAB', nome: 'Laboratório de Inovação', visivel: true }, // unidade sem pessoas
]);

await db.collection('pessoas').insertMany([
  {
    codigo: 'F1234567', nome: 'Marina Souza Lima', nomeSocial: 'Marina Lima',
    cargo: 'Engenheira de Software', competencias: 'Kafka, MongoDB, observabilidade',
    emails: ['marina.lima@example.invalid'], telefonesE164: ['+5511912345678'],
    unidade: { codigo: '0420', sigla: 'PLAT', nome: 'Plataforma de Dados' }, visivel: true,
  },
  {
    codigo: 'F7654321', nome: 'Mariana Alves', cargo: 'Analista de Segurança',
    competencias: 'IAM, resposta a incidentes', emails: ['mariana.alves@example.invalid'],
    telefonesE164: ['+5521912345678'], // mesmo número local, outro DDD
    unidade: { codigo: '0815', sigla: 'SEG', nome: 'Segurança da Informação' }, visivel: true,
  },
  {
    codigo: 'F1112223', nome: 'Marina Costa', cargo: 'Engenheira de Dados',
    competencias: 'Spark, pipelines', emails: ['marina.costa@example.invalid'],
    telefonesE164: [], unidade: { codigo: '0420', sigla: 'PLAT', nome: 'Plataforma de Dados' },
    visivel: false, // perfil oculto: nunca pode aparecer
  },
]);

console.log('Seed concluído.');
await client.close();
