// Utilidades: DOM, chamadas ao banco (Supabase RPC), armazenamento local e sons.
export const URL_API = 'https://xhncsuemwfybihpxzvfj.supabase.co';
// Chave pública (anon). Só dá acesso às funções public.quiz_*, que conferem tudo no servidor.
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhobmNzdWVtd2Z5YmlocHh6dmZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NTY1NjgsImV4cCI6MjA5NTEzMjU2OH0._8x3YWJWLdpk-Yj28fi6qyyKsrZheaUVDbkOZ2kTyGU';

export { KEY as CHAVE_ANON };
// Se o professor entrou com e-mail, as chamadas vão com o token dele (válido por 1 h; biblioteca.js renova).
function tokenConta() { try { const x = JSON.parse(localStorage.getItem('quiz.sessao')); return x && x.exp > Date.now() / 1000 + 5 ? x.token : null; } catch { return null; } }
export async function rpc(nome, args = {}) {
  let r;
  try {
    r = await fetch(`${URL_API}/rest/v1/rpc/${nome}`, {
      method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + (tokenConta() || KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
  } catch { throw new Error('Sem conexão. Confira a internet e tente de novo.'); }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error(d?.message ? traduz(d.message) : 'Algo deu errado. Tente de novo.');
  return d;
}
const ERROS = {
  perguntas_invalidas: 'As frases não estão certas.', quantidade_invalida: 'Use de 1 a 60 lacunas.', grande_demais: 'O texto ficou grande demais.',
  pergunta_invalida: 'Uma das lacunas está incompleta.', sem_codigo: 'Não consegui gerar um código agora. Tente de novo.',
};
const traduz = m => ERROS[m] || m;
export const MSG = {
  nao_encontrada: 'Não achei essa tarefa. Confira o código: ele vale por 24 horas.', encerrada: 'O professor encerrou esta tarefa.',
  apelido_vazio: 'Escreva um apelido.', apelido_em_uso: 'Já tem alguém com esse apelido. Use outro (ex.: com a inicial do sobrenome).',
  lotada: 'Esta tarefa já tem alunos demais.', sem_permissao: 'Link do professor inválido.', jogada_invalida: 'Sua partida não foi encontrada. Entre de novo.',
};

export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
export const btn = (txt, fn, cls = '', attrs = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick: fn, ...attrs }, txt);

export const ls = {
  get(k, def = null) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
export const minhas = () => ls.get('quiz.minhas', []).filter(t => new Date(t.expira_em) > new Date());
export const salvaMinha = t => ls.set('quiz.minhas', [t, ...minhas().filter(x => x.codigo !== t.codigo)].slice(0, 30));

export const embaralha = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const fmtTempo = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const restante = iso => { const ms = new Date(iso) - Date.now(); if (ms <= 0) return 'expirada'; const h2 = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000); return h2 ? `${h2} h ${m} min` : `${m} min`; };
export const linkAluno = c => `${location.origin}/c/${c}`;
export const linkProf = (c, t) => `${location.origin}/painel/${c}#${t}`;
export async function copia(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch {
    const t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = txt; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); return ok;
  }
}

// Sons curtinhos (onda quadrada). Dá para silenciar; a escolha fica salva.
let ac;
export const somLigado = () => ls.get('quiz.som', true);
export const alternaSom = () => { ls.set('quiz.som', !somLigado()); return somLigado(); };
export function bip(notas) {
  if (!somLigado()) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    let t = ac.currentTime;
    for (const [f, d] of notas) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); t += d;
    }
  } catch {}
}
export const somCerto = () => bip([[660, .09], [880, .14]]);
export const somErro = () => bip([[220, .16], [165, .22]]);
export const somFim = () => bip([[523, .1], [659, .1], [784, .1], [1047, .22]]);

// ===== Efeitos (confete em pixels, números flutuantes, contagem). Respeitam "reduzir movimento". =====
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const CORES = ['#ffc233', '#2fbf71', '#4f6bed', '#ff8a3d', '#e5484d', '#8ea2ff', '#f4ecd8', '#c46bff'];
let tela2, ctx2, parts = [], rodando = false;
function prepara() {
  if (tela2) return;
  tela2 = document.createElement('canvas'); tela2.setAttribute('aria-hidden', 'true');
  tela2.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50';
  document.body.append(tela2); ctx2 = tela2.getContext('2d');
  const ajusta = () => { tela2.width = innerWidth; tela2.height = innerHeight; }; ajusta(); addEventListener('resize', ajusta);
}
function laco() {
  ctx2.clearRect(0, 0, tela2.width, tela2.height);
  parts = parts.filter(p => p.y < tela2.height + 20 && p.vida > 0);
  for (const p of parts) {
    p.vx *= .99; p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vida--; p.rot += p.vr;
    ctx2.save(); ctx2.translate(Math.round(p.x), Math.round(p.y)); ctx2.rotate(p.rot); ctx2.fillStyle = p.c; ctx2.globalAlpha = Math.min(1, p.vida / 20);
    ctx2.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); ctx2.restore();
  }
  if (parts.length) requestAnimationFrame(laco); else { rodando = false; ctx2.clearRect(0, 0, tela2.width, tela2.height); }
}
// Explosão de confete a partir de (x, y).
export function confete(x, y, n = 30, forca = 1) {
  if (quieto()) return; prepara();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (3 + Math.random() * 7) * forca;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4 * forca, g: .28, c: CORES[i % CORES.length], s: 6 + Math.floor(Math.random() * 3) * 2, rot: 0, vr: (Math.random() - .5) * .4, vida: 70 + Math.random() * 40 });
  }
  if (!rodando) { rodando = true; requestAnimationFrame(laco); }
}
// Chuva de confete do alto da tela.
export function chuva(n = 90) {
  if (quieto()) return; prepara();
  for (let i = 0; i < n; i++) parts.push({ x: Math.random() * innerWidth, y: -10 - Math.random() * 200, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, g: .05, c: CORES[i % CORES.length], s: 6 + Math.floor(Math.random() * 3) * 2, rot: 0, vr: (Math.random() - .5) * .3, vida: 200 + Math.random() * 80 });
  if (!rodando) { rodando = true; requestAnimationFrame(laco); }
}
// Texto que sobe e some (ex.: +950).
export function flutua(txt, x, y, cor = '#ffc233') {
  if (quieto()) return;
  const e = h('div', { class: 'flutua', 'aria-hidden': 'true', text: txt, style: `left:${x}px;top:${y}px;color:${cor}` });
  document.body.append(e); setTimeout(() => e.remove(), 1000);
}
// Número que "conta" até o valor final.
export function contar(el, ate, ms = 900, de = 0) {
  if (quieto() || ate === de) { el.textContent = ate; return; }
  const t0 = performance.now();
  const f = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(de + (ate - de) * e); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
export const vibra = ms => { try { navigator.vibrate?.(ms); } catch {} };
