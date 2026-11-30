import { h, btn, rpc, MSG, ls, minhas, salvaMinha, embaralha, fmtTempo, restante, linkAluno, linkProf, copia, somLigado, alternaSom, somCerto, somErro, somFim, confete, chuva, flutua, contar, vibra } from './lib.js';
import { frasesDoTexto, partes, reservatorio, lacunasDe, perguntas, textoDaLacuna, sortearErradas } from './lacuna.js';
import { lerImagem, lenta } from './ocr.js';
import { estudo } from './estudo.js';
import { TIPOS_COM_IMAGEM, caixaImagens, anexa } from './imagens.js';
import { painelBiblioteca, salvarAtividade, caixaBancos, salvarBanco } from './biblioteca.js';
import { TIPOS, ORDEM, qCerta, qTexto } from './tipos.js';

const app = document.getElementById('app');
let limpar = []; // funções que desfazem temporizadores da tela atual
const aoSair = f => limpar.push(f);
function tela(...nos) {
  limpar.forEach(f => { try { f(); } catch {} }); limpar = [];
  app.classList.remove('em-jogo');
  app.replaceChildren(topo(), ...nos, rodape());
  window.scrollTo(0, 0);
}

const LOGO = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect width="16" height="16" fill="#1b2152"/><path fill="#f4ecd8" d="M2 3h12v8H2z"/><path fill="#4f6bed" d="M4 5h5v2H4z"/><path fill="#2fbf71" d="M4 8h3v1H4z"/><path fill="#ffc233" d="M10 8h2v1h-2z"/><path fill="#f4ecd8" d="M4 11h3v2z"/></svg>';
function topo() {
  const a = h('a', { class: 'logo', href: '/', onclick: e => { e.preventDefault(); ir('/'); } });
  a.innerHTML = LOGO + '<span>PICO <b>QUIZ</b></span>';
  const som = h('button', { type: 'button', class: 'mudo', 'aria-pressed': String(somLigado()), onclick: e => { const on = alternaSom(); e.currentTarget.textContent = on ? '🔊 Som' : '🔇 Mudo'; e.currentTarget.setAttribute('aria-pressed', String(on)); } }, somLigado() ? '🔊 Som' : '🔇 Mudo');
  return h('header', { class: 'topo' }, a, som);
}
const rodape = () => h('p', { class: 'rodape' }, 'Sem login, sem rastros: tarefas somem em 24 h. ', h('a', { href: 'https://javaijafoi.dev/' }, 'Mais do Peter'));
const erroBox = m => h('div', { class: 'erro-msg', role: 'alert' }, m);
const aviso = (el, msg) => { el.querySelector('.erro-msg')?.remove(); if (msg) el.prepend(erroBox(msg)); };

// ---------- roteador ----------
function ir(path, troca) { troca ? history.replaceState({}, '', path) : history.pushState({}, '', path); rota(); }
window.addEventListener('popstate', rota);
function rota() {
  const p = location.pathname.replace(/\/+$/, '');
  const q = new URLSearchParams(location.search);
  let m;
  if ((m = p.match(/^\/c\/([A-Za-z0-9]{4})$/))) return entrar(m[1].toUpperCase());
  if ((m = p.match(/^\/painel\/([A-Za-z0-9]{4})$/))) return painel(m[1].toUpperCase(), location.hash.slice(1));
  if (p === '/criar') return criar();
  if (q.get('c')) return entrar(q.get('c').toUpperCase().slice(0, 4));
  return inicio();
}

// ---------- início ----------
function inicio() {
  document.title = 'Pico Quiz: tarefas para alunos com código de 4 letras';
  const cod = h('input', { type: 'text', class: 'codigo-in', id: 'cod', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Código da tarefa', placeholder: '····' });
  cod.addEventListener('input', () => { cod.value = cod.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  const go = () => { if (cod.value.length === 4) ir('/c/' + cod.value); else cod.focus(); };
  cod.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const lista = minhas();
  tela(
    h('section', { class: 'cartao' },
      h('h1', { text: 'TEM UM CÓDIGO?' }), h('p', { class: 'nota', text: 'Digite o código de 4 letras que o professor passou.' }),
      h('div', { class: 'campo' }, cod), btn('ENTRAR NA TAREFA', go, 'verde grande')),
    h('section', { class: 'cartao escuro' },
      h('h2', { text: 'SOU PROFESSOR' }),
      h('p', { text: 'Monte uma atividade em minutos, escolha o formato e passe o código para a turma. Vale 24 horas, sem cadastro.' }),
      h('div', { class: 'formatos', 'aria-label': 'Formatos disponíveis' }, ORDEM.map(id => h('span', { title: TIPOS[id].desc }, TIPOS[id].icone + ' ' + TIPOS[id].nome))),
      btn('CRIAR TAREFA', () => ir('/criar'), 'ouro grande')),
    lista.length ? h('section', { class: 'cartao' }, h('h2', { text: 'MINHAS TAREFAS' }), h('div', { class: 'minhas' },
      lista.map(t => h('a', { href: `/painel/${t.codigo}#${t.token}`, onclick: e => { e.preventDefault(); ir(`/painel/${t.codigo}#${t.token}`); } },
        h('span', { text: t.titulo }), h('b', { text: t.codigo })))), h('p', { class: 'nota', text: 'Guardadas só neste aparelho.' })) : null,
  );
}

// ---------- entrar e jogar ----------
async function entrar(codigo) {
  document.title = 'Tarefa ' + codigo + ' · Pico Quiz';
  tela(h('p', { class: 'carregando', text: 'BUSCANDO…' }));
  let t;
  try { t = await rpc('quiz_obter', { p_codigo: codigo }); } catch (e) { return tela(h('section', { class: 'cartao' }, erroBox(e.message), btn('VOLTAR', () => ir('/'), 'vazio'))); }
  if (t.erro) return tela(h('section', { class: 'cartao' }, h('h1', { text: 'OPS' }), erroBox(MSG[t.erro] || t.erro), btn('TENTAR OUTRO CÓDIGO', () => ir('/'), 'azul')));
  const salvo = ls.get('quiz.j.' + codigo);
  if (salvo?.id) return salvo.fim ? fim(t, salvo) : jogar(t, salvo);
  const ap = h('input', { type: 'text', id: 'ap', maxlength: 20, autocomplete: 'nickname', 'aria-label': 'Seu apelido', placeholder: 'Seu apelido', value: ls.get('quiz.apelido', '') });
  const caixa = h('section', { class: 'cartao' },
    h('h1', { text: t.titulo.toUpperCase() }),
    h('p', { class: 'nota', text: `${(TIPOS[t.tipo]?.nome || 'Atividade')} · ${t.perguntas.length} ${t.perguntas.length === 1 ? 'item' : 'itens'} · ${t.config.modo === 'calmo' ? 'sem pressa: vale só acertar' : 'quanto mais rápido, mais pontos'}` }),
    t.encerrada ? erroBox(MSG.encerrada) : null,
    h('div', { class: 'campo' }, h('label', { for: 'ap', text: 'Como você quer aparecer no ranking?' }), ap),
    btn('JOGAR', async e => {
      const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
      try {
        const r = await rpc('quiz_entrar', { p_codigo: codigo, p_apelido: ap.value });
        if (r.erro) { aviso(caixa, MSG[r.erro] || r.erro); b.disabled = false; return; }
        ls.set('quiz.apelido', ap.value.trim());
        const s = { id: r.jogada, apelido: ap.value.trim(), i: 0, pontos: 0, acertos: 0, res: [] };
        ls.set('quiz.j.' + codigo, s); jogar(t, s);
      } catch (er) { aviso(caixa, er.message); b.disabled = false; }
    }, 'verde grande', t.encerrada ? { disabled: true } : {}));
  tela(caixa);
  ap.addEventListener('keydown', e => { if (e.key === 'Enter') caixa.querySelector('.btn').click(); });
}

function jogar(t, s) {
  if (t.tipo === 'cartas' || t.tipo === 'memoria') return estudo(t, s, { tela, ir, aoSair });
  const n = t.perguntas.length, tempo = t.config.tempo * 1000, calmo = t.config.modo === 'calmo';
  let streak = 0;
  const salva = () => ls.set('quiz.j.' + t.codigo, s);
  const prog = h('div', { class: 'prog', 'aria-hidden': 'true' }, t.perguntas.map((_, k) => h('i', { class: s.res[k] === true ? 'ok' : s.res[k] === false ? 'x' : '' })));
  const pts = h('span', { class: 'pts', text: s.pontos + ' pts' });
  const contador = h('span', { text: '' });
  const hud = h('div', { class: 'hud' }, contador, pts);
  const barra = h('div', { class: 'barra', 'aria-hidden': 'true' }, h('i'));
  const alvo = h('div', { 'aria-live': 'polite' });
  tela(hud, calmo ? null : barra, prog, alvo); app.classList.add('em-jogo');

  const proxima = () => {
    let k = -1; for (let x = 0; x < n; x++) if (s.res[x] == null) { k = x; break; }
    if (k < 0) { s.fim = true; salva(); return fim(t, s); }
    mostra(k);
  };
  function mostra(i) {
    s.i = i; salva();
    prog.children[i].classList.add('at');
    contador.textContent = `${i + 1} / ${n}`;
    const q = t.perguntas[i];
    const ehDig = q.k === 'dig', ana = t.tipo === 'ana', forca = t.tipo === 'forca';
    const ordem = ehDig ? [] : t.tipo === 'vf' ? q.o.map((_, k) => k) : embaralha(q.o.map((_, k) => k));
    let travou = false, esgotou = false, t0 = performance.now(), raf;
    const partesT = (ana ? (q.d ? 'Dica: ' + q.d : 'Monte a palavra') : q.t).split('___');
    const frase = h('p', { class: 'pergunta' }, partesT.flatMap((p, k) => k < partesT.length - 1 ? [fmtOut(p), h('span', { class: 'lac', 'aria-label': 'lacuna', text: '______' })] : [fmtOut(p)]));
    const retorno = h('div', { class: 'retorno' });
    let ops = h('div', { class: 'opcoes', role: 'group', 'aria-label': 'Opções' }), valorDig = () => '', entrada = null;
    const responder = async (orig, botao, texto) => {
      if (travou) return; travou = true; cancelAnimationFrame(raf);
      const ms = Math.round(performance.now() - t0);
      const antes = s.pontos;
      ops.classList.add('travado'); ops.querySelectorAll('input,button').forEach(x => { x.disabled = true; });
      let r;
      try { r = await rpc('quiz_responder_v2', { p_jogada: s.id, p_i: i, p_resp: orig, p_ms: ms, ...(texto != null ? { p_texto: texto.trim().replace(/\s+/g, ' ') } : {}) }); }
      catch (e) { travou = false; ops.classList.remove('travado'); ops.querySelectorAll('input,button').forEach(x => { x.disabled = false; }); retorno.replaceChildren(erroBox(e.message)); t0 = performance.now() - ms; tique(); return; }
      if (r.erro === 'ja_respondida') { s.res[i] = s.res[i] ?? false; salva(); return proxima(); }
      if (r.erro) { retorno.replaceChildren(erroBox(MSG[r.erro] || r.erro)); return; }
      s.res[i] = r.ok; s.pontos = r.pontos; if (r.ok) s.acertos++; streak = r.streak; salva();
      contar(pts, r.pontos, 500, antes); pts.classList.remove('bate'); void pts.offsetWidth; pts.classList.add('bate');
      prog.children[i].className = r.ok ? 'ok' : 'x';
      const certaTxt = ehDig ? r.certa_txt : q.o[r.certa];
      if (ehDig) entrada?.classList.add(r.ok ? 'certa' : 'errada');
      else [...ops.children].forEach(b => { const o = +b.dataset.o; if (o === r.certa) b.classList.add('certa'); else if (b === botao) b.classList.add('errada'); else b.classList.add('apagada'); });
      // preenche a lacuna com a palavra certa
      frase.querySelectorAll('.lac').forEach(l => { l.textContent = certaTxt; l.style.color = 'inherit'; });
      (r.ok ? somCerto : somErro)();
      const alvoB = ehDig ? entrada : ops.querySelector('.certa'), rc = (r.ok ? alvoB : botao || alvoB)?.getBoundingClientRect();
      if (r.ok && rc) { confete(rc.left + rc.width / 2, rc.top + rc.height / 2, 28 + Math.min(streak, 6) * 8, 1 + Math.min(streak, 6) * .12); flutua('+' + r.ganho, rc.left + rc.width / 2, rc.top, '#ffc233'); if (streak >= 3) document.body.classList.add('chacoalha'), setTimeout(() => document.body.classList.remove('chacoalha'), 450); }
      else { vibra(120); document.body.classList.add('flash-erro'); setTimeout(() => document.body.classList.remove('flash-erro'), 300); }
      const ultimo = r.final || Array.from({ length: n }, (_, k) => s.res[k]).every(x => x != null);
      retorno.className = 'retorno ' + (r.ok ? 'ok' : 'no');
      retorno.replaceChildren(
        h('b', { text: r.ok ? `✓ ACERTOU +${r.ganho}` : (esgotou ? '⏱ ACABOU O TEMPO' : '✗ ERROU') }),
        ...(r.ok ? (streak > 1 ? [h('span', { class: 'fogo', text: ` 🔥${streak}` })] : []) : [h('span', { text: ` · era “${certaTxt}”` })]));
      // passa sozinho para a próxima; um toque em qualquer lugar adianta
      let seguiu = false;
      const segue = () => { if (seguiu) return; seguiu = true; clearTimeout(tm); document.removeEventListener('pointerdown', segue); proxima(); };
      const tm = setTimeout(segue, r.ok ? 1100 : 2200);
      setTimeout(() => document.addEventListener('pointerdown', segue), 250);
      aoSair(() => { clearTimeout(tm); document.removeEventListener('pointerdown', segue); });
      if (ultimo) retorno.append(h('span', { class: 'toque', text: ' · fim!' }));
    };
    if (ehDig && !ana && !forca) {
      const inp = h('input', { type: 'text', class: 'resp-in', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: 60, 'aria-label': 'Sua resposta', placeholder: 'Digite a resposta' });
      const ok = btn('OK', () => { if (inp.value.trim()) responder(-1, null, inp.value); else inp.focus(); }, 'verde');
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
      valorDig = () => inp.value; entrada = inp; ops = h('div', { class: 'resp-linha' }, inp, ok); setTimeout(() => inp.focus(), 50);
    } else if (ehDig && ana) {
      const letras = [...q.t]; let esc = [];
      const slots = h('div', { class: 'slots' }), tiles = h('div', { class: 'tiles' });
      const desenha = () => {
        slots.replaceChildren(...letras.map((_, k) => h('button', { type: 'button', class: 'slot' + (esc[k] != null ? ' cheio' : ''), 'aria-label': `Letra ${k + 1}`, onclick: () => { if (esc[k] != null) { esc.splice(k, 1); desenha(); } } }, esc[k] != null ? letras[esc[k]].toUpperCase() : '')));
        tiles.replaceChildren(...letras.map((c, k) => h('button', { type: 'button', class: 'tile', disabled: esc.includes(k) ? '' : null, onclick: () => { if (esc.length < letras.length && !travou) { esc.push(k); desenha(); if (esc.length === letras.length) setTimeout(() => responder(-1, null, valorDig()), 180); } } }, c.toUpperCase())));
      };
      valorDig = () => esc.map(k => letras[k]).join(''); entrada = slots;
      ops = h('div', { class: 'anagrama' }, slots, tiles, h('div', { class: 'linha' }, btn('⌫ APAGAR', () => { esc.pop(); desenha(); }, 'vazio'), btn('LIMPAR', () => { esc = []; desenha(); }, 'vazio')));
      desenha();
    } else if (forca) {
      const MAX = 6, ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; let usadas = '';
      const palavra = h('div', { class: 'forca-pal', 'aria-live': 'polite' }), vidas = h('div', { class: 'forca-vidas' }), teclas = h('div', { class: 'forca-teclas' });
      let padrao = null;
      const pinta = r => {
        padrao = r.padrao;
        palavra.replaceChildren(...r.padrao.map(c => h('span', { class: 'fl' + (c === ' ' ? ' esp' : c === null ? '' : ' cheia') }, c === null ? '' : c === ' ' ? '' : c.toUpperCase())));
        vidas.replaceChildren(...Array.from({ length: MAX }, (_, k) => h('i', { class: k < MAX - r.erros ? 'v' : 'v morta', text: '♥' })));
        vidas.setAttribute('aria-label', `${MAX - r.erros} vidas`);
        teclas.querySelectorAll('button').forEach(b => { b.disabled = usadas.includes(b.dataset.l.toLowerCase()) || travou; });
      };
      const consulta = async () => {
        const r = await rpc('quiz_forca', { p_jogada: s.id, p_i: i, p_letras: usadas });
        if (r.erro) throw new Error(MSG[r.erro] || r.erro);
        return r;
      };
      let seq = 0, fim = false;
      ABC.split('').forEach(L => teclas.append(h('button', { type: 'button', class: 'tecla', 'data-l': L, disabled: 'disabled', onclick: async e => {
        if (travou || fim) return; usadas += L.toLowerCase(); e.currentTarget.disabled = true; const meu = ++seq;
        try {
          const r = await consulta(); if (meu !== seq || fim) return;
          const errou = r.erros > (pinta.erros ?? 0); pinta.erros = r.erros; pinta(r);
          errou ? (vibra(60), somErro()) : somCerto();
          if (r.completo) { fim = true; responder(-1, null, r.padrao.join('')); }
          else if (r.erros >= MAX) { fim = true; responder(-1, null, ''); }
        } catch (err) { retorno.replaceChildren(erroBox(err.message)); }
      } }, L)));
      valorDig = () => (padrao || []).map(c => c ?? '_').join(''); entrada = palavra;
      ops = h('div', { class: 'forca' }, vidas, palavra, teclas);
      consulta().then(pinta).catch(e => retorno.replaceChildren(erroBox(e.message)));
    }
    ordem.forEach((orig, pos) => {
      const b = h('button', { type: 'button', class: 'op', 'data-o': orig, onclick: e => responder(orig, e.currentTarget) }, h('i', { class: 'forma', 'aria-hidden': 'true', text: FORMAS[pos] }), h('span', { text: q.o[orig] }));
      b.style.setProperty('--d', (pos * 70) + 'ms'); ops.append(b);
    });
    const tecla = e => { const k = +e.key; if (!ehDig && k >= 1 && k <= ordem.length && !travou && !e.target.closest('input,textarea')) ops.children[k - 1].click(); };
    document.addEventListener('keydown', tecla); aoSair(() => document.removeEventListener('keydown', tecla));
    alvo.replaceChildren(h('section', { class: 'cartao caderno' }, q.i ? h('img', { class: 'q-img', src: q.i, alt: '' }) : null, frase, retorno), ops);
    const tique = () => {
      if (calmo) return; // modo calmo: sem relógio na tela, mas o servidor ainda limita ao tempo
      const f = Math.max(0, 1 - (performance.now() - t0) / tempo);
      barra.firstChild.style.width = (f * 100) + '%'; barra.className = 'barra' + (f < .2 ? ' perigo' : f < .5 ? ' aviso' : '');
      if (f <= 0 && !travou) { esgotou = true; return responder(-1, null, ehDig ? valorDig() : null); }
      raf = requestAnimationFrame(tique);
    };
    tique(); aoSair(() => cancelAnimationFrame(raf));
  }
  proxima();
}
const FORMAS = ['▲', '◆', '●', '■', '★', '♥'];
const fmtOut = p => { const sp = document.createDocumentFragment(); p.split('(…)').forEach((x, k, a) => { sp.append(x); if (k < a.length - 1) sp.append(h('span', { class: 'out', text: '(…)' })); }); return sp; };

async function fim(t, s) {
  const n = t.perguntas.length;
  tela(h('p', { class: 'carregando', text: 'CONTANDO PONTOS…' }));
  let rk = null, falha = null;
  try { rk = await rpc('quiz_ranking', { p_codigo: t.codigo, p_jogada: s.id }); } catch (e) { falha = e.message; }
  somFim();
  const lista = h('ol', { class: 'rank mini' });
  const bigRef = h('span', { class: 'big', text: '0' });
  const eu = () => rk?.eu;
  const pinta = () => {
    const top = (rk?.top || []).slice(0, 5);
    const linhas = top.map(x => h('li', { class: x.apelido === s.apelido ? 'eu' : '' }, h('span', { class: 'n', text: x.apelido }), h('span', { class: 'p', text: x.pontos })));
    if (eu() && eu().pos > 5) linhas.push(h('li', { class: 'eu fora', 'data-pos': eu().pos }, h('span', { class: 'n', text: s.apelido }), h('span', { class: 'p', text: eu().pontos })));
    lista.replaceChildren(...(linhas.length ? linhas : [h('li', { text: 'Ninguém terminou ainda.' })]));
  };
  if (rk && !rk.erro) pinta();
  const pos = h('p', { class: 'posicao' });
  const posTxt = () => { pos.textContent = eu() ? `${eu().pos}º lugar de ${rk.total}` : ''; };
  posTxt();
  const atualiza = async e => { const b = e.currentTarget; b.disabled = true; try { const r = await rpc('quiz_ranking', { p_codigo: t.codigo, p_jogada: s.id }); if (!r.erro) { rk = r; pinta(); posTxt(); } } catch {} b.disabled = false; };
  tela(h('section', { class: 'cartao placar' },
    h('p', { class: 'quem', text: s.apelido }),
    bigRef, h('p', { class: 'acertos', text: `${eu()?.acertos ?? s.acertos} de ${n} certas` }), pos,
    falha ? erroBox(falha) : lista,
    h('div', { class: 'linha' }, btn('↻', atualiza, 'vazio', { 'aria-label': 'Atualizar ranking' }), btn('SAIR', () => ir('/'), 'azul'))));
  app.classList.add('em-jogo');
  const total = eu()?.pontos ?? s.pontos; contar(bigRef, total, 1100);
  const bom = (eu()?.acertos ?? s.acertos) >= Math.ceil(n / 2);
  if (bom) { chuva(eu() && eu().pos <= 3 ? 140 : 80); setTimeout(() => confete(innerWidth / 2, innerHeight * .3, 50, 1.3), 350); }
  if (eu() && eu().pos <= 3) bigRef.before(h('span', { class: 'trofeu', 'aria-hidden': 'true', text: ['🥇', '🥈', '🥉'][eu().pos - 1] }));
}

// ---------- criar tarefa ----------
// Dica: pedir as frases a um chat de IA gratuito (ChatGPT, Claude, Gemini...) e colar o resultado aqui.
function dica(txt, msg) {
  const tema = h('input', { type: 'text', id: 'tema', maxlength: 80, placeholder: 'Ex.: verbo ser e estar, 5º ano' });
  const n = h('select', { id: 'qtd', 'aria-label': 'Quantidade de frases' }, [5, 10, 15, 20].map(k => h('option', { value: k, selected: k === 10 ? '' : null }, k + ' frases')));
  const pedido = () => `Crie ${n.value} frases em português para uma atividade de completar a frase${tema.value.trim() ? ' sobre: ' + tema.value.trim() : ''}. Escreva uma frase por linha, sem numeração, sem marcadores, sem títulos e sem comentários, só as frases, e use frases completas que terminem com ponto.`;
  const ok = h('p', { class: 'nota', role: 'status' });
  return h('details', { class: 'dica' }, h('summary', { text: '💡 Dica: peça as frases a uma IA gratuita' }),
    h('p', { text: 'Cole o pedido abaixo no ChatGPT, no Claude, no Gemini ou em qualquer chat gratuito. Depois copie as frases que ele escrever e toque em COLAR aqui embaixo.' }),
    h('div', { class: 'campo' }, h('label', { for: 'tema', text: 'Tema (opcional)' }), tema), h('div', { class: 'campo' }, n),
    h('div', { class: 'linha' }, btn('COPIAR O PEDIDO', async () => { ok.textContent = (await copia(pedido())) ? 'Pedido copiado! Cole no chat da IA.' : 'Não consegui copiar.'; }, 'ouro'),
      h('a', { class: 'btn vazio', href: 'https://chatgpt.com/', target: '_blank', rel: 'noopener' }, 'ABRIR CHATGPT'),
      h('a', { class: 'btn vazio', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener' }, 'ABRIR CLAUDE')), ok,
    h('p', { class: 'nota', text: 'Confira as frases antes de usar: a IA pode errar. O texto só sai do seu aparelho quando você gera o código.' }));
}
function criar() {
  document.title = 'Criar tarefa · Pico Quiz';
  const D = { tipo: 'lacuna', titulo: '', texto: '', frases: [], lacunas: [], perguntas: [], modo: 'velocidade', tempo: 20, prontas: false, salvaId: null };
  const perguntasFinais = () => (D.tipo === 'lacuna' && !D.prontas ? perguntas(D.frases, D.lacunas) : D.perguntas);
  const abrirSalva = (a, id) => {
    Object.assign(D, { tipo: a.tipo, titulo: a.titulo, texto: a.texto || '', perguntas: a.perguntas, modo: a.config?.modo || 'velocidade', tempo: a.config?.tempo || TIPOS[a.tipo]?.tempo || 20, salvaId: id, prontas: a.tipo === 'lacuna' });
    a.tipo === 'lacuna' ? passo4() : lista();
  };
  const passos = n => h('div', { class: 'passos', 'aria-label': `Passo ${n} de 4` }, [1, 2, 3, 4].map(k => h('i', { class: k <= n ? 'on' : '' })));

  const passosT = (n, tot) => h('div', { class: 'passos', 'aria-label': `Passo ${n} de ${tot}` }, Array.from({ length: tot }, (_, k) => h('i', { class: k < n ? 'on' : '' })));

  function escolher() {
    tela(h('section', { class: 'cartao' }, h('h1', { text: 'QUE ATIVIDADE?' }), h('p', { class: 'nota', text: 'Escolha o formato. Você ainda pode voltar e trocar.' }),
      h('div', { class: 'tipos' }, ORDEM.map(id => h('button', { type: 'button', class: 'tipo', onclick: () => { D.tipo = id; D.prontas = false; D.salvaId = null; D.tempo = TIPOS[id].tempo ?? 20; D.texto = ''; id === 'lacuna' ? passo1() : lista(); } },
        h('span', { class: 'ic', 'aria-hidden': 'true', text: TIPOS[id].icone }), h('b', { text: TIPOS[id].nome }), h('small', { text: TIPOS[id].desc })))),
      h('p', { style: 'margin-top:16px' }, btn('VOLTAR', () => ir('/'), 'vazio'))), painelBiblioteca(TIPOS, abrirSalva));
  }

  // Atividades de uma linha por item (múltipla escolha, V/F, pares, digitada, anagrama).
  function lista() {
    const def = TIPOS[D.tipo]; const msg = h('div');
    const tit = h('input', { type: 'text', id: 'tit', maxlength: 80, placeholder: def.nome, value: D.titulo });
    const txt = h('textarea', { id: 'txt', placeholder: def.exemplo, 'aria-describedby': 'aj', style: 'min-height:200px' }); txt.value = D.texto;
    const previa = h('div', { class: 'previa', role: 'status' });
    const atualiza = () => {
      D.texto = txt.value; const r = def.parse(txt.value); D.perguntas = r.perguntas;
      previa.replaceChildren(h('b', { text: r.perguntas.length ? `✓ ${r.perguntas.length} ${def.rotulo}` : (txt.value.trim() ? '' : 'Escreva uma por linha, ou use a dica de IA acima.') }),
        ...r.avisos.slice(0, 4).map(a => h('p', { class: 'aviso-l', text: '⚠ ' + a })), ...(r.avisos.length > 4 ? [h('p', { class: 'aviso-l', text: `…e mais ${r.avisos.length - 4} linhas com problema.` })] : []));
      comImg?.atualiza();
    };
    const comImg = TIPOS_COM_IMAGEM.includes(D.tipo) ? caixaImagens(D, m => aviso(msg, m)) : null;
    txt.addEventListener('input', atualiza);
    const tema = h('input', { type: 'text', id: 'tema', maxlength: 80, placeholder: 'Ex.: animais, 5º ano' });
    const qtd = h('select', { id: 'qtd', 'aria-label': 'Quantidade' }, [5, 10, 15, 20].map(k => h('option', { value: k, selected: k === 10 ? '' : null }, k + (D.tipo === 'pares' || D.tipo === 'cartas' || D.tipo === 'memoria' ? ' pares' : D.tipo === 'ana' || D.tipo === 'forca' ? ' palavras' : ' itens'))));
    const ok = h('p', { class: 'nota', role: 'status' });
    const ia = h('details', { class: 'dica' }, h('summary', { text: '💡 Dica: peça a uma IA gratuita para gerar' }),
      h('p', { text: 'Copie o pedido, cole no ChatGPT, Claude ou Gemini, depois copie a resposta e toque em COLAR.' }),
      h('div', { class: 'campo' }, h('label', { for: 'tema', text: 'Tema (opcional)' }), tema), h('div', { class: 'campo' }, qtd),
      h('div', { class: 'linha' }, btn('COPIAR O PEDIDO', async () => { ok.textContent = (await copia(def.prompt(tema.value.trim(), qtd.value))) ? 'Pedido copiado! Cole no chat da IA.' : 'Não consegui copiar.'; }, 'ouro'),
        h('a', { class: 'btn vazio', href: 'https://chatgpt.com/', target: '_blank', rel: 'noopener' }, 'ABRIR CHATGPT'),
        h('a', { class: 'btn vazio', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener' }, 'ABRIR CLAUDE')), ok);
    tela(h('section', { class: 'cartao' }, passosT(1, 2), h('h1', { text: def.nome.toUpperCase() }), h('p', { class: 'nota', id: 'aj', text: def.ajuda }), msg,
      h('div', { class: 'campo' }, h('label', { for: 'tit', text: 'Título da tarefa' }), tit), ia,
      ...(comImg ? [comImg.el] : []),
      caixaBancos(D.tipo, linhas => { txt.value = (txt.value.trim() ? txt.value.trim() + '\n' : '') + linhas.join('\n'); atualiza(); }),
      h('div', { class: 'campo' }, h('label', { for: 'txt', text: 'Conteúdo (uma linha por item)' }), txt,
        h('div', { class: 'linha', style: 'margin-top:8px' },
          btn('📋 COLAR', async () => { try { const t = (await navigator.clipboard.readText()).trim(); if (!t) return aviso(msg, 'A área de transferência está vazia.'); txt.value = (txt.value.trim() ? txt.value.trim() + '\n' : '') + t; aviso(msg, null); atualiza(); } catch { aviso(msg, 'O navegador não deixou colar sozinho. Toque no campo e cole com o menu (ou Ctrl+V).'); } }, 'vazio'),
          btn('VER EXEMPLO', () => { txt.value = def.exemplo; atualiza(); }, 'vazio'), btn('LIMPAR', () => { txt.value = ''; atualiza(); }, 'vazio'),
          btn('📚 SALVAR COMO BANCO', async e => { const b = e.currentTarget; if (!txt.value.trim()) return aviso(msg, 'Escreva alguns itens antes de salvar o banco.'); b.disabled = true; try { await salvarBanco({ titulo: tit.value.trim() || def.nome, tipo: D.tipo, itens: txt.value.trim() }); aviso(msg, null); b.textContent = '✓ BANCO SALVO'; } catch (er) { aviso(msg, er.message); b.disabled = false; } }, 'vazio'))), previa,
      h('div', { class: 'linha' }, btn('VOLTAR', escolher, 'vazio'), btn('CONTINUAR', () => {
        D.titulo = tit.value.trim(); atualiza();
        if (!D.perguntas.length) return aviso(msg, 'Ainda não há nenhum item válido. Veja o formato acima ou toque em VER EXEMPLO.');
        if (D.perguntas.length > 60) return aviso(msg, 'O máximo é 60 itens por tarefa.');
        if (anexa(D) > 1200000) return aviso(msg, 'As imagens somam demais. Tire algumas ou use menos itens com imagem.');
        passo4();
      }, 'verde'))));
    atualiza();
  }

  function passo1() {
    const tit = h('input', { type: 'text', id: 'tit', maxlength: 80, placeholder: 'Ex.: Verbo ser e estar', value: D.titulo });
    const txt = h('textarea', { id: 'txt', placeholder: 'Uma frase por linha:\nEu vou ao mercado hoje.\nElas estão felizes com o resultado.' }); txt.value = D.texto;
    const msg = h('div'); const st = h('p', { class: 'nota', role: 'status' });
    const arq = h('input', { type: 'file', accept: 'image/*', class: 'sr', id: 'foto', tabindex: '-1', onchange: async () => {
      const f = arq.files[0]; if (!f) return;
      if (lenta() && !confirm('Vou baixar o leitor de texto (uns 4 MB, só desta vez). Continuar?')) return;
      st.textContent = 'Preparando o leitor de texto… (na primeira vez baixa uns 4 MB)'; foto.disabled = true;
      try {
        const out = await lerImagem(f, m => { if (m.status === 'recognizing text') st.textContent = `Lendo a imagem… ${Math.round(m.progress * 100)}%`; });
        txt.value = (txt.value.trim() ? txt.value.trim() + '\n' : '') + out;
        st.textContent = out ? 'Pronto! Confira o texto: o leitor pode errar uma letra ou outra. Corrija à vontade.' : 'Não encontrei texto na foto. Tente com mais luz e o caderno bem enquadrado.';
      } catch (e) { st.textContent = ''; aviso(msg, e.message); }
      foto.disabled = false; arq.value = '';
    } });
    const foto = btn('📷 FOTOGRAFAR OU ESCOLHER FOTO', () => arq.click(), 'vazio');
    arq.setAttribute('capture', 'environment');
    tela(h('section', { class: 'cartao' }, passos(1), h('h1', { text: 'COMPLETE A FRASE' }),
      h('p', { class: 'nota', text: 'Passo 1: o texto. As frases ficam só no seu aparelho até você gerar o código.' }), msg,
      h('div', { class: 'campo' }, h('label', { for: 'tit', text: 'Título da tarefa' }), tit),
      dica(txt, msg),
      h('div', { class: 'campo' }, h('label', { for: 'txt', text: 'Frases (uma por linha)' }), txt,
        h('div', { class: 'linha', style: 'margin-top:8px' }, btn('📋 COLAR', async () => {
          try { const t = (await navigator.clipboard.readText()).trim(); if (!t) return aviso(msg, 'A área de transferência está vazia. Copie as frases antes.');
            txt.value = (txt.value.trim() ? txt.value.trim() + '\n' : '') + t.replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, ''); aviso(msg, null);
          } catch { aviso(msg, 'O navegador não deixou colar sozinho. Toque no campo e use "Colar" do menu (ou Ctrl+V).'); }
        }, 'vazio'), btn('LIMPAR', () => { txt.value = ''; }, 'vazio'))),
      h('div', { class: 'campo' }, foto, arq, st),
      h('div', { class: 'linha' }, btn('VOLTAR', escolher, 'vazio'), btn('ESCOLHER LACUNAS', () => {
        const f = frasesDoTexto(txt.value);
        D.titulo = tit.value.trim(); D.texto = txt.value;
        if (!f.length) return aviso(msg, 'Escreva pelo menos uma frase.');
        if (f.length > 40) return aviso(msg, 'Use até 40 frases por tarefa.');
        if (!f.some(x => partes(x).some(p => p.w))) return aviso(msg, 'Não achei palavras nas frases.');
        const antigas = new Map(D.frases.map(x => [x.txt, x]));
        D.frases = f.map(x => antigas.get(x) ?? { txt: x, partes: partes(x), sel: new Set() });
        passo2();
      }, 'verde'))));
  }

  function passo2() {
    const msg = h('div'); const cont = h('p', { class: 'nota', role: 'status' });
    const total = () => D.frases.reduce((a, f) => a + f.sel.size, 0);
    const conta = () => { cont.textContent = `${total()} ${total() === 1 ? 'lacuna escolhida' : 'lacunas escolhidas'}`; };
    const lista = D.frases.map(fr => h('div', { class: 'frase' }, fr.partes.map((p, i) => p.w
      ? h('button', { type: 'button', class: 'w' + (fr.sel.has(i) ? ' on' : ''), 'aria-pressed': String(fr.sel.has(i)), onclick: e => { fr.sel.has(i) ? fr.sel.delete(i) : fr.sel.add(i); e.currentTarget.classList.toggle('on'); e.currentTarget.setAttribute('aria-pressed', String(fr.sel.has(i))); conta(); } }, p.s)
      : p.s)));
    conta();
    tela(h('section', { class: 'cartao' }, passos(2), h('h1', { text: 'ESCOLHA AS LACUNAS' }),
      h('p', { class: 'nota', text: 'Passo 2: toque nas palavras que o aluno vai ter que acertar. Pode marcar várias na mesma frase.' }), msg, lista, cont,
      h('div', { class: 'linha' }, btn('VOLTAR', passo1, 'vazio'), btn('CONTINUAR', () => {
        if (!total()) return aviso(msg, 'Toque em pelo menos uma palavra.');
        if (total() > 60) return aviso(msg, 'O máximo é 60 lacunas por tarefa. Tire algumas.');
        const reserva = reservatorio(D.frases.map(f => f.txt));
        const velhas = new Map(D.lacunas.map(l => [D.frases[l.f]?.txt + '|' + l.k, l]));
        D.lacunas = lacunasDe(D.frases, reserva).map(l => { const v = velhas.get(D.frases[l.f].txt + '|' + l.k); return v && v.certa === l.certa ? Object.assign(l, { erradas: v.erradas }) : l; });
        D.reserva = reserva; passo3();
      }, 'verde'))));
  }

  function passo3() {
    const msg = h('div');
    const blocos = D.lacunas.map(l => {
      const ins = [0, 1, 2].map(k => h('input', { type: 'text', maxlength: 40, 'aria-label': `Opção errada ${k + 1}`, placeholder: 'opção errada', value: l.erradas[k] || '', oninput: e => { l.erradas[k] = e.target.value; } }));
      const preenche = () => ins.forEach((x, k) => { x.value = l.erradas[k] || ''; }); l.preenche = preenche;
      const sorteia = () => { l.erradas = sortearErradas(l.certa, D.reserva); preenche(); };
      const sentenca = h('p', { class: 't' }); sentenca.append(...textoDaLacuna(D.frases[l.f], l.k).split('___').flatMap((p, k, a) => k < a.length - 1 ? [p, h('span', { class: 'vazio-t', text: '______' })] : [p]));
      return h('div', { class: 'bloco' }, sentenca, h('span', { class: 'cert', text: '✓ ' + l.certa }), h('div', { class: 'dist' }, ins),
        h('p', { style: 'margin:8px 0 0' }, h('button', { type: 'button', class: 'btn vazio', style: 'min-height:40px;padding:4px 12px;font-size:16px', onclick: sorteia }, '🎲 Sortear outras')));
    });
    tela(h('section', { class: 'cartao' }, passos(3), h('h1', { text: 'OPÇÕES ERRADAS' }),
      h('p', { class: 'nota', text: 'Passo 3: escolha de onde vêm as opções erradas e depois ajuste cada uma. Deixe em branco para ter menos opções.' }), msg, dicaOpcoes(), blocos,
      h('div', { class: 'linha' }, btn('VOLTAR', passo2, 'vazio'), btn('CONTINUAR', () => {
        if (D.lacunas.some(l => !l.erradas.some(x => x.trim() && x.trim().toLowerCase() !== l.certa.toLowerCase()))) return aviso(msg, 'Cada lacuna precisa de pelo menos uma opção errada.');
        passo4();
      }, 'verde'))));
  }

  // Pede à IA gratuita opções erradas parecidas: uma linha por lacuna, "certa, errada1, errada2, errada3".
  function dicaOpcoes() {
    const ok = h('p', { class: 'nota', role: 'status' });
    const resp = h('textarea', { id: 'resp', style: 'min-height:120px', placeholder: 'vou, vai, vamos, vão\nfelizes, felizes, tristes, alegre' });
    const pedido = () => 'Preciso de opções erradas para um exercício de completar a frase, em português. Abaixo, cada linha tem uma frase com uma lacuna (___) e, entre colchetes, a palavra certa.\n'
      + 'Responda com UMA linha para cada lacuna, na mesma ordem, no formato: palavra certa, errada 1, errada 2, errada 3\n'
      + 'As erradas devem ser parecidas com a certa (mesma classe gramatical, tamanho e tema semelhantes), plausíveis, mas incorretas naquela frase. Sem numeração, sem marcadores, sem comentários e sem linhas em branco: só as linhas, separadas por vírgula.\n\n'
      + D.lacunas.map((l, i) => `${i + 1}. ${textoDaLacuna(D.frases[l.f], l.k)} [${l.certa}]`).join('\n');
    const aplica = () => {
      const lin = resp.value.split('\n').map(x => x.trim()).filter(Boolean).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').split(/[,;]/).map(y => y.trim()).filter(Boolean));
      if (lin.length !== D.lacunas.length) { ok.textContent = `A IA mandou ${lin.length} ${lin.length === 1 ? 'linha' : 'linhas'}, mas são ${D.lacunas.length} lacunas. Peça de novo ou ajuste o texto colado.`; return; }
      let ruins = 0;
      D.lacunas.forEach((l, i) => {
        const certa = l.certa.toLowerCase(), outras = lin[i].filter(x => x.toLowerCase() !== certa);
        if (lin[i][0]?.toLowerCase() !== certa) ruins++;
        l.erradas = [...new Set(outras)].slice(0, 3); if (!l.erradas.length) l.erradas = sortearErradas(l.certa, D.reserva);
        l.preenche?.();
      });
      ok.textContent = 'Opções aplicadas!' + (ruins ? ` Em ${ruins} ${ruins === 1 ? 'linha' : 'linhas'} a primeira palavra não era a certa: confira.` : '') + ' Revise abaixo.';
    };
    const painelIA = h('div', { class: 'dica', hidden: '' },
      h('p', { text: '1) Copie o pedido e cole no ChatGPT, Claude ou Gemini. 2) Copie a resposta dele e cole aqui embaixo. 3) Toque em USAR AS OPÇÕES.' }),
      h('div', { class: 'linha' }, btn('COPIAR O PEDIDO', async () => { ok.textContent = (await copia(pedido())) ? 'Pedido copiado! Cole no chat da IA.' : 'Não consegui copiar.'; }, 'ouro'),
        h('a', { class: 'btn vazio', href: 'https://chatgpt.com/', target: '_blank', rel: 'noopener' }, 'ABRIR CHATGPT'),
        h('a', { class: 'btn vazio', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener' }, 'ABRIR CLAUDE')),
      h('div', { class: 'campo', style: 'margin-top:12px' }, h('label', { for: 'resp', text: 'Resposta da IA (uma linha por lacuna)' }), resp),
      h('div', { class: 'linha' }, btn('📋 COLAR', async () => { try { resp.value = (await navigator.clipboard.readText()).trim(); } catch { ok.textContent = 'O navegador não deixou colar sozinho. Toque no campo e cole com o menu (ou Ctrl+V).'; } }, 'vazio'), btn('USAR AS OPÇÕES', aplica, 'verde')), ok);
    const painelSorteio = h('div', { class: 'linha' }, btn('🎲 SORTEAR DE NOVO TODAS', () => D.lacunas.forEach(l => { l.erradas = sortearErradas(l.certa, D.reserva); l.preenche?.(); }), 'vazio'));
    const mostra = m => {
      painelIA.hidden = m !== 'ia'; painelSorteio.hidden = m !== 'sorteio'; ok.textContent = '';
      if (m === 'manual') { D.lacunas.forEach(l => { l.erradas = []; l.preenche?.(); }); document.querySelector('.dist input')?.focus(); }
    };
    const modo = (v, t, d, on) => h('label', {}, h('input', { type: 'radio', name: 'omodo', value: v, checked: on ? '' : null, onchange: () => mostra(v) }), h('span', {}, h('b', { text: t }), d));
    painelIA.hidden = true;
    return h('div', { class: 'campo' }, h('label', { text: 'De onde vêm as opções erradas?' }),
      h('div', { class: 'escolha' }, modo('sorteio', '🎲 Sorteio', 'Palavras do próprio texto.', true), modo('ia', '🤖 IA gratuita', 'Palavras mais parecidas.'), modo('manual', '✍️ Eu escrevo', 'Limpa tudo para você digitar.')),
      h('p', { class: 'nota' }, 'Em qualquer um dos três você pode editar cada opção logo abaixo.'), painelSorteio, painelIA);
  }

  function passo4() {
    const msg = h('div');
    const modo = (v, t, d) => h('label', {}, h('input', { type: 'radio', name: 'modo', value: v, checked: D.modo === v ? '' : null, onchange: () => { D.modo = v; } }), h('span', {}, h('b', { text: t }), d));
    const tempo = h('select', { id: 'tempo', onchange: e => { D.tempo = +e.target.value; } }, [...new Set([10, 15, 20, 30, 40, 45, 60, 90, D.tempo])].sort((a, b) => a - b).map(s => h('option', { value: s, selected: s === D.tempo ? '' : null }, s + ' segundos')));
    tela(h('section', { class: 'cartao' }, D.tipo === 'lacuna' ? passos(4) : passosT(2, 2), h('h1', { text: 'COMO VAI VALER' }), msg,
      h('div', { class: 'campo' }, h('label', { text: 'Pontuação' }), h('div', { class: 'escolha' },
        modo('velocidade', 'Corrida', 'Acertou rápido, ganha mais (de 500 a 1000 por lacuna).'),
        modo('calmo', 'Sem pressa', 'Cada acerto vale 1000, sem relógio na tela. Bom para crianças.'))),
      h('div', { class: 'campo' }, h('label', { for: 'tempo', text: 'Tempo máximo por lacuna' }), tempo),
      h('p', { class: 'nota', text: 'Acertos seguidos dão bônus de até 250 pontos. A tarefa e o código somem sozinhos em 24 horas.' }),
      h('div', { class: 'linha' }, btn('VOLTAR', D.prontas ? escolher : D.tipo === 'lacuna' ? passo3 : lista, 'vazio'), btn('💾 SALVAR NA BIBLIOTECA', async e => {
        const b = e.currentTarget; b.disabled = true; b.textContent = 'SALVANDO…';
        try { const r = await salvarAtividade({ id: D.salvaId, titulo: D.titulo || TIPOS[D.tipo].nome, tipo: D.tipo, texto: D.texto, perguntas: perguntasFinais(), config: { modo: D.modo, tempo: D.tempo } }); D.salvaId = r.id; b.textContent = '✓ SALVO'; }
        catch (er) { aviso(msg, er.message); b.textContent = '💾 SALVAR NA BIBLIOTECA'; } b.disabled = false;
      }, 'vazio'), btn('GERAR CÓDIGO', async e => {
        const b = e.currentTarget; b.disabled = true; b.textContent = 'GERANDO…';
        try {
          const r = await rpc('quiz_criar', { p_titulo: D.titulo || TIPOS[D.tipo].nome, p_tipo: D.tipo, p_perguntas: perguntasFinais(), p_config: { modo: D.modo, tempo: D.tempo } });
          salvaMinha({ codigo: r.codigo, token: r.token, titulo: D.titulo || TIPOS[D.tipo].nome, expira_em: r.expira_em });
          pronto(r);
        } catch (er) { aviso(msg, er.message); b.disabled = false; b.textContent = 'GERAR CÓDIGO'; }
      }, 'ouro'))));
  }

  function pronto(r) {
    const link = linkAluno(r.codigo), prof = linkProf(r.codigo, r.token);
    const ok = h('p', { class: 'nota', role: 'status' });
    const cp = (t, m) => async () => { ok.textContent = (await copia(t)) ? m : 'Não consegui copiar. Selecione e copie à mão.'; };
    const zap = 'https://wa.me/?text=' + encodeURIComponent(`Tarefa "${D.titulo || 'Complete a frase'}": entre em ${link} ou digite o código ${r.codigo} em ${location.origin}`);
    tela(h('section', { class: 'cartao' }, h('h1', { text: 'TAREFA PRONTA!' }),
      h('p', { text: 'Passe este código para os alunos. Vale por 24 horas (até ' + new Date(r.expira_em).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + ').' }),
      h('div', { class: 'codigo-gigante', role: 'img', 'aria-label': 'Código ' + r.codigo.split('').join(' ') }, r.codigo),
      h('p', { class: 'nota', style: 'text-align:center', text: 'Alunos entram em ' + location.host + ' e digitam o código.' }),
      h('div', { class: 'linha' }, btn('COPIAR LINK DOS ALUNOS', cp(link, 'Link copiado.'), 'verde'), h('a', { class: 'btn vazio', href: zap, target: '_blank', rel: 'noopener' }, 'MANDAR NO WHATSAPP')), ok),
    h('section', { class: 'cartao escuro' }, h('h2', { text: 'SEU PAINEL' }),
      h('p', { text: 'Veja quem já respondeu, o ranking e quais lacunas mais deram trabalho. Este endereço é só seu: guarde-o (também fica salvo neste aparelho).' }),
      h('div', { class: 'linha' }, btn('ABRIR PAINEL', () => ir(`/painel/${r.codigo}#${r.token}`), 'ouro'), btn('COPIAR LINK DO PAINEL', cp(prof, 'Link do painel copiado.'), 'vazio'))));
  }
  escolher();
}

// ---------- painel do professor ----------
async function painel(codigo, token) {
  document.title = 'Painel ' + codigo + ' · Pico Quiz';
  let alvo = h('div'); tela(h('p', { class: 'carregando', text: 'ABRINDO…' }));
  const carrega = async () => {
    let p; try { p = await rpc('quiz_painel', { p_codigo: codigo, p_token: token }); } catch (e) { return { erro: e.message, bruto: true }; }
    return p;
  };
  let p = await carrega();
  if (p.erro) return tela(h('section', { class: 'cartao' }, h('h1', { text: 'PAINEL' }), erroBox(p.bruto ? p.erro : MSG[p.erro] || p.erro), btn('VOLTAR', () => ir('/'), 'vazio')));
  const nq = () => p.perguntas.length;
  const desenha = () => {
    const fin = p.jogadas.filter(j => j.final), andam = p.jogadas.length - fin.length;
    const media = fin.length ? Math.round(fin.reduce((a, j) => a + j.acertos, 0) / fin.length / nq() * 100) : null;
    const porQ = p.perguntas.map((q, i) => {
      const r = p.jogadas.flatMap(j => j.respostas.filter(x => x.i === i));
      const certos = r.filter(x => x.ok).length;
      return { q, i, n: r.length, pct: r.length ? Math.round(certos / r.length * 100) : null };
    });
    const ordenadas = [...porQ].filter(x => x.n).sort((a, b) => a.pct - b.pct);
    const link = linkAluno(p.codigo);
    const msg = h('p', { class: 'nota', role: 'status' });
    const apagar = btn('APAGAR TAREFA', async e => {
      const b = e.currentTarget;
      if (!b.dataset.sim) { b.dataset.sim = '1'; b.textContent = 'TOQUE DE NOVO PARA APAGAR'; setTimeout(() => { delete b.dataset.sim; b.textContent = 'APAGAR TAREFA'; }, 4000); return; }
      await rpc('quiz_apagar', { p_codigo: p.codigo, p_token: token }); ls.set('quiz.minhas', minhas().filter(x => x.codigo !== p.codigo)); ir('/');
    }, 'perigo');
    alvo.replaceChildren(
      h('section', { class: 'cartao' }, h('h1', { text: p.titulo.toUpperCase() }),
        h('div', { class: 'codigo-gigante' }, p.codigo),
        h('p', { class: 'nota', style: 'text-align:center', text: `${p.encerrada ? 'Encerrada' : 'Aberta'} · expira em ${restante(p.expira_em)} · ${p.config.modo === 'calmo' ? 'sem pressa' : 'corrida'} · ${p.config.tempo}s por lacuna` }),
        h('div', { class: 'linha' },
          btn('COPIAR LINK', async () => { msg.textContent = (await copia(link)) ? 'Link copiado.' : 'Não consegui copiar.'; }, 'verde'),
          btn(p.encerrada ? 'REABRIR' : 'ENCERRAR ENTRADAS', async () => { await rpc('quiz_encerrar', { p_codigo: p.codigo, p_token: token, p_encerrada: !p.encerrada }); await atualiza(); }, 'vazio')), msg),
      h('section', { class: 'cartao' }, h('h2', { text: 'RESUMO' }),
        h('p', { text: `${fin.length} ${fin.length === 1 ? 'aluno terminou' : 'alunos terminaram'}${andam ? `, ${andam} ainda jogando` : ''}.${media != null ? ` Média de acertos: ${media}%.` : ''}` }),
        ordenadas.length ? h('p', { class: 'nota', text: 'Lacunas que mais deram trabalho:' }) : null,
        ordenadas.slice(0, 3).map(x => h('div', { class: 'bloco' }, h('p', { class: 't', text: qTexto(x.q, p.tipo) }), h('span', { class: 'pbar' }, h('i', { style: `width:${x.pct}%` })), ' ' + x.pct + '% acertaram'))),
      h('section', { class: 'cartao' }, h('h2', { text: 'ALUNOS' }),
        p.jogadas.length ? h('div', { class: 'rolagem' }, h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['#', 'APELIDO', 'PONTOS', 'ACERTOS', 'TEMPO'].map(c => h('th', { text: c })))),
          h('tbody', {}, p.jogadas.map((j, k) => h('tr', { class: j.final ? '' : 'nf' }, h('td', { text: k + 1 }), h('td', { text: j.apelido + (j.final ? '' : ' (jogando)') }), h('td', { text: j.pontos }), h('td', { text: `${j.acertos}/${nq()}` }), h('td', { text: fmtTempo(j.tempo_ms) })))))) : h('p', { class: 'nota', text: 'Ainda ninguém entrou. Passe o código para a turma.' }),
        h('div', { class: 'linha', style: 'margin-top:16px' }, btn('ATUALIZAR', atualiza, 'vazio'), btn('BAIXAR PLANILHA (CSV)', () => csv(p), 'vazio'))),
      h('section', { class: 'cartao' }, h('h2', { text: 'LACUNA POR LACUNA' }),
        porQ.map(x => h('div', { class: 'bloco' }, h('p', { class: 't', text: `${x.i + 1}. ` + qTexto(x.q, p.tipo) }),
          x.n ? h('span', null, h('span', { class: 'pbar' }, h('i', { style: `width:${x.pct}%` })), ` ${x.pct}% acertaram (${x.n} respostas)`) : h('span', { class: 'nota', text: 'Sem respostas ainda' })))),
      h('section', { class: 'cartao' }, h('h2', { text: 'ZONA DE PERIGO' }), h('p', { class: 'nota', text: 'Apaga a tarefa e todas as respostas agora. O código para de funcionar.' }), apagar));
  };
  const atualiza = async () => { const n = await carrega(); if (!n.erro) { p = n; desenha(); } };
  desenha(); tela(alvo);
  const iv = setInterval(atualiza, 15000); aoSair(() => clearInterval(iv));
}
function csv(p) {
  const q = s => { s = String(s); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const linhas = [['Apelido', 'Pontos', 'Acertos', 'Total', 'Tempo (s)', 'Terminou', ...p.perguntas.map((x, i) => `L${i + 1}: ${qCerta(x)}`)].map(q).join(',')];
  p.jogadas.forEach(j => linhas.push([j.apelido, j.pontos, j.acertos, p.perguntas.length, Math.round(j.tempo_ms / 1000), j.final ? 'sim' : 'não', ...p.perguntas.map((_, i) => { const r = j.respostas.find(x => x.i === i); return r ? (r.ok ? 'certo' : 'errado') : ''; })].map(q).join(',')));
  const a = h('a', { href: URL.createObjectURL(new Blob(['﻿' + linhas.join('\n')], { type: 'text/csv' })), download: `quiz-${p.codigo}.csv` }); a.click();
}

rota();
