// "Complete a frase": quebra o texto em palavras, marca lacunas e monta as perguntas.
import { embaralha } from './lib.js';
const RE = /(\p{L}[\p{L}\p{N}'’-]*)/gu;
const FILLER = ['casa', 'muito', 'para', 'fazer', 'bem', 'mais', 'onde', 'sempre', 'depois', 'ainda', 'porque', 'também'];

export const frasesDoTexto = txt => txt.split(/\n+/).map(s => s.trim()).filter(Boolean);
export function partes(frase) {
  return frase.split(RE).map((s, i) => ({ w: i % 2 === 1, s })).filter(p => p.s !== '');
}
const cap = (w, igual) => igual ? w[0].toUpperCase() + w.slice(1) : w;

// Palavras do texto inteiro, para servirem de opções erradas.
export function reservatorio(frases) {
  const set = new Set();
  for (const f of frases) for (const p of partes(f)) if (p.w && p.s.length >= 2) set.add(p.s.toLowerCase());
  return [...set];
}
export function sortearErradas(certa, reserva, n = 3, antes = []) {
  const c = certa.toLowerCase();
  const evita = new Set([c, ...antes.map(x => x.toLowerCase())]);
  let pool = reserva.filter(w => !evita.has(w));
  pool = embaralha(pool).sort((a, b) => Math.abs(a.length - c.length) - Math.abs(b.length - c.length) + (Math.random() - .5) * 3);
  const out = pool.slice(0, n);
  for (const f of embaralha(FILLER)) { if (out.length >= n) break; if (!evita.has(f) && !out.includes(f)) out.push(f); }
  const maiuscula = certa[0] !== certa[0].toLowerCase();
  return out.map(w => cap(w, maiuscula));
}

// frases: [{ partes, sel:Set<idx>, }] -> lacunas: [{ f, k, certa, erradas:[] }]
export function lacunasDe(frases, reserva) {
  const out = [];
  frases.forEach((fr, f) => [...fr.sel].sort((a, b) => a - b).forEach(k => {
    const certa = fr.partes[k].s;
    out.push({ f, k, certa, erradas: sortearErradas(certa, reserva) });
  }));
  return out;
}
export function textoDaLacuna(fr, k) {
  return fr.partes.map((p, i) => !p.w ? p.s : i === k ? '___' : fr.sel.has(i) ? '(…)' : p.s).join('');
}
// Monta o que vai para o servidor: opções embaralhadas e índice da certa.
export function perguntas(frases, lacunas) {
  return lacunas.map(l => {
    const erradas = [...new Set(l.erradas.map(x => x.trim()).filter(x => x && x.toLowerCase() !== l.certa.toLowerCase()))];
    const o = embaralha([l.certa, ...erradas]);
    return { t: textoDaLacuna(frases[l.f], l.k), o, c: o.indexOf(l.certa) };
  });
}
