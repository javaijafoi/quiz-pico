// Utilidades: DOM, chamadas ao banco (Supabase RPC), armazenamento local e sons.
export const URL_API = 'https://xhncsuemwfybihpxzvfj.supabase.co';
// Chave pública (anon). Só dá acesso às funções public.quiz_*, que conferem tudo no servidor.
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhobmNzdWVtd2Z5YmlocHh6dmZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NTY1NjgsImV4cCI6MjA5NTEzMjU2OH0._8x3YWJWLdpk-Yj28fi6qyyKsrZheaUVDbkOZ2kTyGU';

export async function rpc(nome, args = {}) {
  let r;
  try {
    r = await fetch(`${URL_API}/rest/v1/rpc/${nome}`, {
      method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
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
