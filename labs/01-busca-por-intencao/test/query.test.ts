import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, tokenize, toE164 } from '../src/query.js';

test('classifica pelo formato', () => {
  const casos: [string, string][] = [
    ['F1234567', 'codigoCompleto'],
    ['f123', 'codigoParcial'],
    ['ana@example.invalid', 'email'],
    ['0420', 'codigoUnidade'],
    ['11912345678', 'telefone'],
    ['marina', 'texto'],
    ['C1', 'texto'],       // curto demais para código
    ['12345678', 'texto'], // ambíguo: o formato sozinho não decide
  ];
  for (const [entrada, esperado] of casos) assert.equal(classify(entrada), esperado, entrada);
});

test('telefone formatado vira um único token E.164', () => {
  const { tokens } = tokenize('+55 (11) 91234-5678');
  assert.equal(tokens.length, 1);
  assert.equal(tokens[0].cls, 'telefone');
  assert.equal(tokens[0].value, '+5511912345678');
});

test('normaliza código, e-mail e preserva zeros de unidade', () => {
  const { tokens } = tokenize('f1234567 Ana@Example.INVALID 0420');
  assert.deepEqual(tokens.map((t) => t.value), ['F1234567', 'ana@example.invalid', '0420']);
});

test('deduplica antes de consultar o banco, inclusive com acento e caixa', () => {
  const { tokens } = tokenize('Marina MARINA marína');
  assert.equal(tokens.length, 1);
});

test('limita tokens e sinaliza truncamento', () => {
  const { tokens, truncated } = tokenize('a b c d e f g h');
  assert.equal(tokens.length, 6);
  assert.equal(truncated, true);
});

test('toE164 assume Brasil quando faltam DDI', () => {
  assert.equal(toE164('11912345678'), '+5511912345678');
  assert.equal(toE164('5511912345678'), '+5511912345678');
});
