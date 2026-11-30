// Tipos de atividade. Cada um transforma o texto do professor em perguntas neutras que o servidor sabe corrigir:
//   { t, o:[...], c:int }           múltipla escolha (também usada por verdadeiro/falso e combinar pares)
//   { k:'dig', t, d?, c:[aceitas] } resposta digitada (também usada pelo anagrama)
import { embaralha } from './lib.js';

const sep = l => (l.includes('|') ? l.split('|') : l.split(/\s*;\s*/)).map(x => x.trim());
const linhas = txt => txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, ''));

function parseMC(txt) {
  const perguntas = [], avisos = [];
  linhas(txt).forEach((l, i) => {
    const [t, certa, ...erradas] = sep(l); const err = [...new Set(erradas.filter(Boolean))].filter(x => x.toLowerCase() !== (certa || '').toLowerCase());
    if (!t || !certa || err.length < 1) return avisos.push(`Linha ${i + 1}: precisa de pergunta | certa | pelo menos 1 errada.`);
    const o = embaralha([certa, ...err.slice(0, 5)]); perguntas.push({ t, o, c: o.indexOf(certa) });
  });
  return { perguntas, avisos };
}
const SIM = /^(v|verdadeiro|verdade|certo|c|sim|true)$/i, NAO = /^(f|falso|errado|e|nao|não|false)$/i;
function parseVF(txt) {
  const perguntas = [], avisos = [];
  linhas(txt).forEach((l, i) => {
    const p = sep(l); const r = p.pop(); const t = p.join(' | ');
    if (!t || !(SIM.test(r) || NAO.test(r))) return avisos.push(`Linha ${i + 1}: termine com | V (verdadeiro) ou | F (falso).`);
    perguntas.push({ t, o: ['Verdadeiro', 'Falso'], c: SIM.test(r) ? 0 : 1 });
  });
  return { perguntas, avisos };
}
function parsePares(txt) {
  const pares = [], avisos = [];
  linhas(txt).forEach((l, i) => {
    const m = l.match(/^(.+?)\s*(?:=|\|)\s*(.+)$/);
    if (!m) return avisos.push(`Linha ${i + 1}: use termo = significado.`);
    pares.push([m[1].trim(), m[2].trim()]);
  });
  if (pares.length && pares.length < 2) avisos.push('Escreva pelo menos 2 pares.');
  const perguntas = pares.length < 2 ? [] : pares.map(([t, certa], i) => {
    const outras = embaralha(pares.filter((_, k) => k !== i).map(x => x[1]).filter(x => x.toLowerCase() !== certa.toLowerCase())).slice(0, 3);
    const o = embaralha([certa, ...outras]); return { t, o, c: o.indexOf(certa) };
  });
  return { perguntas, avisos };
}
function parseDig(txt) {
  const perguntas = [], avisos = [];
  linhas(txt).forEach((l, i) => {
    const [t, ...c] = sep(l); const cs = c.filter(Boolean);
    if (!t || !cs.length) return avisos.push(`Linha ${i + 1}: use pergunta | resposta | outra resposta aceita (opcional).`);
    perguntas.push({ k: 'dig', t, c: cs.slice(0, 10) });
  });
  return { perguntas, avisos };
}
export function embaralhaPalavra(p) {
  const a = [...p]; if (new Set(a).size < 2) return p;
  let s; for (let k = 0; k < 20; k++) { s = embaralha(a).join(''); if (s !== p) break; } return s;
}
function parseAna(txt) {
  const perguntas = [], avisos = [];
  linhas(txt).forEach((l, i) => {
    const [pal, dica] = sep(l); const w = (pal || '').replace(/\s+/g, '');
    if (w.length < 3 || w.length > 14 || /[|=]/.test(w)) return avisos.push(`Linha ${i + 1}: palavra de 3 a 14 letras, sem espaços (opcional: | dica).`);
    perguntas.push({ k: 'dig', t: embaralhaPalavra(w.toLowerCase()), d: dica || undefined, c: [w] });
  });
  return { perguntas, avisos };
}

function parseForca(txt) {
  const perguntas = [], avisos = [];
  linhas(txt).forEach((l, i) => {
    const [pal, dica] = sep(l); const w = (pal || '').trim();
    if (w.length < 3 || w.length > 20 || /[|=]/.test(w)) return avisos.push(`Linha ${i + 1}: palavra de 3 a 20 letras (opcional: | dica).`);
    perguntas.push({ k: 'dig', t: dica || 'Descubra a palavra', c: [w] });
  });
  return { perguntas, avisos };
}

function parseCartas(txt) {
  const perguntas = [], avisos = [];
  linhas(txt).forEach((l, i) => {
    const m = l.match(/^(.+?)\s*(?:=|\|)\s*(.+)$/);
    if (!m || m[1].length > 100 || m[2].length > 160) return avisos.push(`Linha ${i + 1}: use termo = significado (até 100 e 160 letras).`);
    perguntas.push({ k: 'card', t: m[1].trim(), b: m[2].trim() });
  });
  if (perguntas.length === 1) avisos.push('Escreva pelo menos 2 itens.');
  return { perguntas: perguntas.length < 2 ? [] : perguntas, avisos };
}

const aviso = 'Escreva só as linhas, sem numeração, sem comentários e sem linhas em branco.';
export const TIPOS = {
  lacuna: { nome: 'Complete a frase', icone: '✏️', desc: 'Escolha as palavras que viram lacuna.' },
  mc: {
    nome: 'Múltipla escolha', icone: '🔠', desc: 'Pergunta com uma certa e algumas erradas.', tempo: 20, dificil: 'op',
    ajuda: 'Uma pergunta por linha: pergunta | resposta certa | errada | errada | errada',
    exemplo: 'Qual é a capital do Brasil? | Brasília | São Paulo | Rio de Janeiro | Salvador\nQuanto é 7 x 8? | 56 | 54 | 63 | 48',
    parse: parseMC, rotulo: 'perguntas',
    prompt: (tema, n) => `Crie ${n} perguntas de múltipla escolha em português${tema ? ' sobre: ' + tema : ''}. Uma pergunta por linha, neste formato exato: pergunta | resposta certa | errada | errada | errada. As erradas devem ser plausíveis. ${aviso}`,
  },
  vf: {
    nome: 'Verdadeiro ou falso', icone: '✅', desc: 'Afirmações para julgar.', tempo: 15, vf: true,
    ajuda: 'Uma afirmação por linha, terminando com | V ou | F',
    exemplo: 'O Sol é uma estrela. | V\nA baleia é um peixe. | F',
    parse: parseVF, rotulo: 'afirmações',
    prompt: (tema, n) => `Crie ${n} afirmações para um exercício de verdadeiro ou falso em português${tema ? ' sobre: ' + tema : ''}, misturando verdadeiras e falsas. Uma por linha, neste formato exato: afirmação | V (se verdadeira) ou afirmação | F (se falsa). ${aviso}`,
  },
  pares: {
    nome: 'Combinar pares', icone: '🔗', desc: 'Termo e significado; o aluno acha o par.', tempo: 20,
    ajuda: 'Um par por linha: termo = significado (mínimo 2 pares)',
    exemplo: 'dog = cachorro\ncat = gato\nbird = pássaro\nfish = peixe',
    parse: parsePares, rotulo: 'pares',
    prompt: (tema, n) => `Crie ${n} pares de termo e significado em português${tema ? ' sobre: ' + tema : ''}. Um par por linha, neste formato exato: termo = significado. ${aviso}`,
  },
  dig: {
    nome: 'Resposta digitada', icone: '⌨️', desc: 'O aluno digita a resposta curta.', tempo: 30,
    ajuda: 'Uma pergunta por linha: pergunta | resposta | outra resposta aceita (opcional)',
    exemplo: 'Capital da França? | Paris\nPlural de animal? | animais',
    parse: parseDig, rotulo: 'perguntas',
    prompt: (tema, n) => `Crie ${n} perguntas de resposta curta (uma ou duas palavras) em português${tema ? ' sobre: ' + tema : ''}. Uma por linha, neste formato exato: pergunta | resposta | outra resposta aceita (opcional). ${aviso}`,
  },
  forca: {
    nome: 'Forca', icone: '🪢', desc: 'O aluno chuta letras e tem 6 vidas.', tempo: 60, dica: true,
    ajuda: 'Uma palavra por linha, com dica opcional: palavra | dica',
    exemplo: 'girafa | animal de pescoço comprido\nescola | lugar onde se estuda\nmaçã',
    parse: parseForca, rotulo: 'palavras',
    prompt: (tema, n) => `Crie uma lista de ${n} palavras em português${tema ? ' sobre: ' + tema : ''}, cada uma com 4 a 12 letras. Uma por linha, neste formato exato: palavra | dica curta. ${aviso}`,
  },
  cartas: {
    nome: 'Cartas de estudo', icone: '🃏', desc: 'Vire a carta, confira e marque o que já sabe.', tempo: 20, estudo: true,
    ajuda: 'Um item por linha: termo = significado (mínimo 2)',
    exemplo: 'dog = cachorro\ncat = gato\nbird = pássaro\nfish = peixe',
    parse: parseCartas, rotulo: 'itens',
    prompt: (tema, n) => `Crie ${n} pares de termo e significado em português${tema ? ' sobre: ' + tema : ''}. Um par por linha, neste formato exato: termo = significado. ${aviso}`,
  },
  memoria: {
    nome: 'Jogo da memória', icone: '🧠', desc: 'Ache os pares termo e significado.', tempo: 20, estudo: true,
    ajuda: 'Um item por linha: termo = significado (mínimo 2)',
    exemplo: 'dog = cachorro\ncat = gato\nbird = pássaro\nfish = peixe',
    parse: parseCartas, rotulo: 'itens',
    prompt: (tema, n) => `Crie ${n} pares de termo e significado em português${tema ? ' sobre: ' + tema : ''}. Um par por linha, neste formato exato: termo = significado. ${aviso}`,
  },
  ana: {
    nome: 'Anagrama', icone: '🔤', desc: 'Letras embaralhadas para montar a palavra.', tempo: 40, dica: true,
    ajuda: 'Uma palavra por linha, com dica opcional: palavra | dica',
    exemplo: 'escola | lugar onde se estuda\ncaderno | guarda a lição\nlápis',
    parse: parseAna, rotulo: 'palavras',
    prompt: (tema, n) => `Crie uma lista de ${n} palavras em português${tema ? ' sobre: ' + tema : ''}, cada uma com 4 a 10 letras e sem espaços. Uma por linha, neste formato exato: palavra | dica curta. ${aviso}`,
  },
};
export const ORDEM = ['lacuna', 'mc', 'vf', 'pares', 'dig', 'ana', 'forca', 'cartas', 'memoria'];
export const qCerta = q => q.k === 'card' ? q.b : q.k === 'dig' ? q.c[0] : q.o[q.c];
export const qTexto = (q, tipo) => tipo === 'ana' ? `${q.d ? q.d + ' · ' : ''}${q.c[0]}` : tipo === 'forca' ? `${q.t} · ${q.c[0]}` : q.t.includes('___') ? q.t.replace('___', '[ ' + qCerta(q) + ' ]') : `${q.t} → ${qCerta(q)}`;
