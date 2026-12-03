# Lab 02 — Vector Search com Automated Embedding (planejado)

Pergunta do lab: o que a busca lexical do Lab 01 não resolve? Consultas por significado, como "quem entende de mensageria" para um perfil que diz "Kafka".

## Escopo

- Mesmo Diretório Aurora do Lab 01, com o campo `competencias` em texto livre e mais pessoas.
- Índice `vectorSearch` com campo `autoEmbed` (modelos Voyage AI) em `competencias`, mais `filter` em `visivel`.
- Consulta `$vectorSearch` com texto, não vetor.
- Códigos, e-mails e telefones continuam no caminho lexical.

## Pré-requisitos a confirmar antes de começar

- [ ] Tag da imagem com Automated Embedding (a documentação cita `mongodb-atlas-local:preview`)
- [ ] `VOYAGE_API_KEY` no `.env` (nunca versionado)
- [ ] Modelos disponíveis no `mongot` autogerenciado: `voyage-4`, `voyage-4-lite`, `voyage-4-large`, `voyage-code-3`
- [ ] Custo por milhão de tokens de cada modelo no momento do teste

## Perguntas que o lab precisa responder

1. Recall@10 e NDCG@10 em consultas descritivas, por modelo.
2. Impacto zero nas classes de navegação do Lab 01.
3. Custo de indexação e de consulta, latência e tempo de reindexação.
4. Lab 03 (híbrido) e Lab 04 (comparação com modelos abertos e outros provedores) partem daqui.

## Governança

O texto indexado e consultado vai para a API da Voyage. Neste lab os dados são sintéticos. Em dados reais de pessoas, isso exige avaliação de segurança e LGPD antes de qualquer piloto.
