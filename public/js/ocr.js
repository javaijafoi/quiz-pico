// OCR no navegador (Tesseract.js). A foto nunca sai do aparelho; só o motor e o idioma são baixados (uns 4 MB, uma vez).
const CDN = 'https://cdn.jsdelivr.net/';
let tess;
const carrega = () => tess ??= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = CDN + 'npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  s.onload = () => ok(window.Tesseract); s.onerror = () => { tess = null; no(new Error('Não consegui baixar o leitor de texto.')); }; document.head.append(s);
});
export const lenta = () => { const c = navigator.connection; return !!c && (c.saveData || c.type === 'cellular' || /^(slow-2g|2g|3g)$/.test(c.effectiveType || '')); };
export async function lerImagem(arquivo, aoProgredir) {
  const T = await carrega();
  const w = await T.createWorker(['por'], 1, { langPath: CDN + 'gh/naptha/tessdata@gh-pages/4.0.0_fast', logger: m => aoProgredir?.(m) });
  try { const r = await w.recognize(arquivo); return limpa(r.data.text); } finally { await w.terminate(); }
}
// Junta linhas quebradas no meio da frase e separa nas pontuações finais.
export function limpa(t) {
  const linhas = t.replace(/\r/g, '').split('\n').map(l => l.replace(/[|_]{2,}/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = []; let cur = '';
  for (const l of linhas) { cur = cur ? cur + ' ' + l : l; if (/[.!?…]["”')]?$/.test(cur)) { out.push(cur); cur = ''; } }
  if (cur) out.push(cur);
  return out.join('\n');
}
