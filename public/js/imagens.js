// Imagens opcionais nas perguntas: reduzidas no aparelho (JPEG, até 480 px) e guardadas dentro da própria tarefa,
// que some em 24 h junto com elas. Nada vai para outro serviço.
import { h, btn } from './lib.js';

export const TIPOS_COM_IMAGEM = ['mc', 'vf', 'dig', 'forca'];
const LIMITE = 70000; // caracteres do data URL por imagem

export async function reduz(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('Não consegui abrir essa imagem.');
  let lado = 480, q = 0.72, url = '';
  for (let tent = 0; tent < 8; tent++) {
    const e = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * e)); c.height = Math.max(1, Math.round(bmp.height * e));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    url = c.toDataURL('image/jpeg', q);
    if (url.length <= LIMITE) return url;
    q = Math.max(0.4, q - 0.1); lado = Math.round(lado * 0.85);
  }
  throw new Error('A imagem ficou grande demais mesmo reduzida. Tente outra.');
}

// D.imgs: { [texto da pergunta]: dataURL }. Devolve { el, atualiza }.
export function caixaImagens(D, aviso) {
  const lista = h('div', { class: 'imgs-lista' });
  const el = h('details', { class: 'dica' }, h('summary', { text: '🖼️ Imagens nas perguntas (opcional)' }),
    h('p', { class: 'nota', text: 'A imagem é reduzida aqui no aparelho e fica guardada só dentro da tarefa. Some junto com ela em 24 horas.' }), lista);
  D.imgs = D.imgs || {};
  const atualiza = () => {
    const itens = D.perguntas.slice(0, 60);
    lista.replaceChildren(...itens.map(q => {
      const tem = D.imgs[q.t];
      const arq = h('input', { type: 'file', accept: 'image/*', class: 'sr', tabindex: '-1', onchange: async () => {
        const f = arq.files[0]; if (!f) return;
        try { D.imgs[q.t] = await reduz(f); atualiza(); } catch (e) { aviso(e.message); }
        arq.value = '';
      } });
      return h('div', { class: 'img-item' }, tem ? h('img', { src: tem, alt: '', class: 'img-mini' }) : null,
        h('span', { text: q.t.length > 60 ? q.t.slice(0, 57) + '…' : q.t }),
        btn(tem ? 'TROCAR' : '+ IMAGEM', () => arq.click(), 'vazio'), tem ? btn('✕', () => { delete D.imgs[q.t]; atualiza(); }, 'vazio', { 'aria-label': 'Remover imagem' }) : null, arq);
    }));
  };
  return { el, atualiza };
}

export function anexa(D) {
  let total = 0;
  D.perguntas.forEach(q => { const u = D.imgs?.[q.t]; if (u) { q.i = u; total += u.length; } else delete q.i; });
  return total;
}
