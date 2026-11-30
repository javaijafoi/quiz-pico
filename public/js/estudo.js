// Atividades de estudo (sem pontuação no servidor): cartas de estudo e jogo da memória.
// O verso das cartas é público de propósito: é material de estudo, não prova.
import { h, btn, embaralha, somCerto, somErro, somFim, confete, chuva, vibra } from './lib.js';

export function estudo(t, s, { tela, ir, aoSair }) {
  const n = t.perguntas.length;
  document.title = t.titulo + ' · Pico Quiz';
  const fimTela = (titulo, linhas, de_novo) => {
    somFim(); chuva(60);
    tela(h('section', { class: 'cartao fim-estudo' }, h('h1', { text: titulo }), ...linhas.map(l => h('p', { class: 'nota', text: l })),
      h('div', { class: 'linha' }, btn('JOGAR DE NOVO', de_novo, 'verde grande'), btn('OUTRO CÓDIGO', () => ir('/'), 'vazio'))));
  };
  return t.tipo === 'memoria' ? memoria() : cartas();

  function cartas() {
    const rodar = () => {
      let fila = embaralha(t.perguntas.map((_, k) => k)), sabidas = 0, viradas = 0, tentativas = 0;
      const hud = h('div', { class: 'hud' }, h('span', { class: 'est-prog' }), h('span'));
      const alvo = h('div', { 'aria-live': 'polite' });
      tela(hud, alvo); document.getElementById('app').classList.add('em-jogo');
      const atualiza = () => { hud.firstChild.textContent = `${sabidas} / ${n} SABIDAS`; };
      const mostra = () => {
        atualiza();
        if (!fila.length) return fimTela('TUDO NA CABEÇA!', [`Você marcou as ${n} cartas como sabidas${tentativas ? ` (precisou rever ${tentativas} ${tentativas === 1 ? 'vez' : 'vezes'})` : ' de primeira'}.`], rodar);
        const q = t.perguntas[fila[0]]; let verso = false;
        const face = h('button', { type: 'button', class: 'carta', 'aria-label': 'Virar a carta' }, h('small', { text: 'TERMO' }), h('span', { text: q.t }));
        const acoes = h('div', { class: 'linha acoes-carta' });
        const vira = () => {
          if (verso) return; verso = true; viradas++;
          face.classList.add('vira'); face.firstChild.textContent = 'RESPOSTA'; face.lastChild.textContent = q.b;
          acoes.replaceChildren(
            btn('✗ NÃO', () => { somErro(); vibra(40); tentativas++; fila.push(fila.shift()); mostra(); }, 'vazio grande'),
            btn('✓ SEI', e => { somCerto(); const r = e.currentTarget.getBoundingClientRect(); confete(r.left + r.width / 2, r.top, 18); sabidas++; fila.shift(); mostra(); }, 'verde grande'));
        };
        face.addEventListener('click', vira);
        acoes.replaceChildren(h('p', { class: 'nota', style: 'text-align:center', text: 'Toque na carta para ver a resposta.' }));
        alvo.replaceChildren(h('section', { class: 'cartao caderno' }, face), acoes);
      };
      mostra();
    };
    rodar();
  }

  function memoria() {
    const rodar = () => {
      const escolhidos = embaralha(t.perguntas.map((_, k) => k)).slice(0, 8);
      const cartasJ = embaralha(escolhidos.flatMap(k => [{ k, txt: t.perguntas[k].t, lado: 't' }, { k, txt: t.perguntas[k].b, lado: 'b' }]));
      let aberta = null, trava = false, acertos = 0, jogadas = 0; const t0 = performance.now();
      const hud = h('div', { class: 'hud' }, h('span', { class: 'est-prog', text: '0 JOGADAS' }), h('span', { class: 'pts', text: `0 / ${escolhidos.length}` }));
      const cols = cartasJ.length <= 8 || cartasJ.length > 12 ? 4 : 3;
      const grade = h('div', { class: 'memoria', style: `--cols:${cols}` });
      const els = cartasJ.map((c, idx) => {
        const b = h('button', { type: 'button', class: 'mem', 'aria-label': `Carta ${idx + 1}` }, h('span', { class: 'frente', text: '?' }), h('span', { class: 'verso', text: c.txt }));
        b.addEventListener('click', () => {
          if (trava || b.classList.contains('aberta') || b.classList.contains('par')) return;
          b.classList.add('aberta');
          if (!aberta) { aberta = { c, b }; return; }
          jogadas++; hud.firstChild.textContent = `${jogadas} JOGADAS`;
          const a = aberta; aberta = null;
          if (a.c.k === c.k && a.c.lado !== c.lado) {
            acertos++; somCerto(); hud.lastChild.textContent = `${acertos} / ${escolhidos.length}`;
            [a.b, b].forEach(x => { x.classList.remove('aberta'); x.classList.add('par'); });
            const r = b.getBoundingClientRect(); confete(r.left + r.width / 2, r.top + r.height / 2, 16);
            if (acertos === escolhidos.length) setTimeout(() => fimTela('MEMÓRIA DE ELEFANTE!', [`${escolhidos.length} pares em ${jogadas} jogadas e ${Math.round((performance.now() - t0) / 1000)} segundos.`], rodar), 700);
          } else {
            trava = true; somErro(); vibra(40);
            const tm = setTimeout(() => { [a.b, b].forEach(x => x.classList.remove('aberta')); trava = false; }, 1000);
            aoSair(() => clearTimeout(tm));
          }
        });
        return b;
      });
      grade.append(...els);
      tela(hud, h('section', { class: 'cartao' }, grade)); document.getElementById('app').classList.add('em-jogo');
    };
    rodar();
  }
}
