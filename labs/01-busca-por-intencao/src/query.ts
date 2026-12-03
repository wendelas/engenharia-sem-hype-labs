// Tokenização, classificação por formato e normalização canônica.
export type TokenClass =
  | 'codigoCompleto' | 'codigoParcial' | 'codigoUnidade'
  | 'email' | 'telefone' | 'texto';

export type FieldGroup =
  | 'codigo' | 'nome' | 'cargo' | 'unidadeSigla' | 'unidadeNome'
  | 'unidadeCodigo' | 'email' | 'telefone' | 'competencias';

export interface QueryToken {
  raw: string;      // como o usuário digitou
  value: string;    // forma canônica usada na consulta
  cls: TokenClass;
  position: number; // posição original, útil para diagnóstico
}

// Grupos de campos permitidos por classe. Só 'texto' é ambíguo.
export const ALLOWED: Record<TokenClass, FieldGroup[]> = {
  codigoCompleto: ['codigo'],
  codigoParcial: ['codigo'],
  codigoUnidade: ['unidadeCodigo'],
  email: ['email'],
  telefone: ['telefone'],
  texto: ['nome', 'cargo', 'unidadeSigla', 'unidadeNome', 'competencias'],
};

export function classify(raw: string): TokenClass {
  if (/^[A-Za-z]\d{7}$/.test(raw)) return 'codigoCompleto';
  if (/^[A-Za-z]\d{2,6}$/.test(raw)) return 'codigoParcial';
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw)) return 'email';
  if (/^\d{1,6}$/.test(raw)) return 'codigoUnidade';
  const digits = raw.replace(/\D/g, '');
  if (/^[\d+()\-]+$/.test(raw) && digits.length >= 10) return 'telefone';
  return 'texto';
}

// Premissa do laboratório: telefones brasileiros. Ajuste para o seu domínio.
export function toE164(digits: string): string {
  if (digits.startsWith('55') && digits.length >= 12) return `+${digits}`;
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  return `+${digits}`;
}

export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
}

function normalize(raw: string, cls: TokenClass): string {
  switch (cls) {
    case 'codigoCompleto':
    case 'codigoParcial': return raw.toUpperCase();
    case 'email': return raw.toLowerCase();
    case 'telefone': return toE164(raw.replace(/\D/g, ''));
    case 'codigoUnidade': return raw; // zeros à esquerda são significativos aqui
    case 'texto': return raw;
  }
}

export interface TokenizeResult { tokens: QueryToken[]; truncated: boolean }

export function tokenize(input: string, maxTokens = 6, maxChars = 200): TokenizeResult {
  const text = input.trim().slice(0, maxChars);
  if (!text) return { tokens: [], truncated: false };

  // Entrada inteira com cara de telefone vira um único token.
  const digits = text.replace(/\D/g, '');
  if (/[+()\-]/.test(text) && /^[\d\s+()\-]+$/.test(text) && digits.length >= 10) {
    return {
      tokens: [{ raw: text, value: toE164(digits), cls: 'telefone', position: 0 }],
      truncated: false,
    };
  }

  const seen = new Set<string>();
  const tokens: QueryToken[] = [];
  text.split(/\s+/).forEach((raw, position) => {
    const cls = classify(raw);
    const value = normalize(raw, cls);
    const key = `${cls}:${fold(value)}`;
    if (seen.has(key)) return; // deduplica antes de gastar consultas
    seen.add(key);
    tokens.push({ raw, value, cls, position });
  });

  return { tokens: tokens.slice(0, maxTokens), truncated: tokens.length > maxTokens };
}
