// Biblioteca do professor e bancos de itens (Supabase, schema quiz).
// Sem login: a biblioteca é aberta por um código de recuperação "id.segredo" guardado neste aparelho.
import { h, btn, rpc as rpcAnon, ls, copia, embaralha, URL_API, CHAVE_ANON } from './lib.js';

const CHAVE = 'quiz.bib';
export const bib = () => { const b = ls.get(CHAVE, null); return b?.conta && !sessao() ? null : b; }; // { id, segredo } (anônima) ou { id, segredo: null, conta: true }

// ---------- Conta opcional (Supabase Auth, e-mail) ----------
const SESSAO = 'quiz.sessao';
export const sessao = () => ls.get(SESSAO, null);
const guardaSessao = d => ls.set(SESSAO, { token: d.access_token, refresh: d.refresh_token, exp: Math.floor(Date.now() / 1000) + (d.expires_in || 3600), email: d.user?.email ?? sessao()?.email ?? '' });
async function auth(rota, corpo, query = '') {
  const r = await fetch(`${URL_API}/auth/v1/${rota}${query}`, { method: 'POST', headers: { apikey: CHAVE_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }).catch(() => { throw new Error('Sem conexão. Confira a internet e tente de novo.'); });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const m = String(d.msg || d.message || d.error_description || ''); throw new Error(/rate limit|security purposes/i.test(m) ? 'Muitos e-mails enviados. Espere alguns minutos e tente de novo.' : /expired|invalid/i.test(m) ? 'Código inválido ou vencido. Peça um novo.' : (m || 'Não consegui entrar. Tente de novo.')); }
  return d;
}
async function renova() {
  const x = sessao(); if (!x || x.exp > Date.now() / 1000 + 60) return;
  try { guardaSessao(await auth('token', { refresh_token: x.refresh }, '?grant_type=refresh_token')); } catch { ls.del(SESSAO); }
}
const chama = async (n, a) => { await renova(); return rpcAnon(n, a); };

// Volta do link do e-mail: o Supabase manda #access_token=...
(function capturaRetorno() {
  try {
    if (!location.hash.includes('access_token=')) return;
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.get('access_token')) { guardaSessao({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600 }); history.replaceState({}, '', location.pathname); }
  } catch {}
})();

export const enviarLink = email => auth('otp', { email, create_user: true }, '?redirect_to=' + encodeURIComponent(location.origin + '/criar'));
export async function confirmarCodigo(email, token) { guardaSessao(await auth('verify', { type: 'email', email, token })); }
// Liga esta sessão à conta: junta a biblioteca anônima (se houver) à da conta.
export async function ligarConta() {
  if (!sessao()) return null;
  const b = bib();
  const r = await chama('quiz_conta_entrar', { p_bib: b && !b.conta ? b.id : null, p_segredo: b && !b.conta ? b.segredo : null });
  if (r?.erro) throw new Error('Não consegui ligar sua conta. Entre de novo.');
  ls.set(CHAVE, { id: r.id, segredo: null, conta: true }); const x = sessao(); if (x) ls.set(SESSAO, { ...x, email: r.email || x.email });
  return r;
}
export function sair() { ls.del(SESSAO); if (bib()?.conta) ls.del(CHAVE); }

export async function garanteBib() {
  let b = bib(); if (b) return b;
  if (sessao()) { await ligarConta(); return bib(); }
  const r = await chama('quiz_bib_criar'); b = { id: r.id, segredo: r.segredo }; ls.set(CHAVE, b); return b;
}
export const codigoRecuperacao = () => { const b = bib(); return b ? `${b.id}.${b.segredo}` : ''; };
export function usarCodigo(txt) {
  const m = String(txt || '').trim().match(/^([0-9a-f-]{36})\.([0-9a-f]{24})$/i);
  if (!m) throw new Error('Esse código de recuperação não está certo. Copie ele inteiro.');
  ls.set(CHAVE, { id: m[1].toLowerCase(), segredo: m[2].toLowerCase() });
}
const ERROS = { sem_permissao: 'Esse código de recuperação não funciona mais.', biblioteca_cheia: 'A biblioteca chegou ao limite. Apague alguma atividade.', nao_encontrada: 'Não achei essa atividade.' };
const checa = r => { if (r?.erro) throw new Error(ERROS[r.erro] || r.erro); return r; };

export const salvarAtividade = async ({ id, titulo, tipo, texto, perguntas, config }) => {
  const b = await garanteBib();
  return checa(await chama('quiz_bib_salvar', { p_bib: b.id, p_segredo: b.segredo, p_id: id || null, p_titulo: titulo, p_tipo: tipo, p_texto: texto || '', p_perguntas: perguntas, p_config: config || {} }));
};
export const listarAtividades = async () => { const b = bib(); if (!b) return []; return checa(await chama('quiz_bib_listar', { p_bib: b.id, p_segredo: b.segredo })).atividades; };
export const obterAtividade = async id => { const b = bib(); return checa(await chama('quiz_bib_obter', { p_bib: b.id, p_segredo: b.segredo, p_id: id })); };
export const apagarAtividade = async id => { const b = bib(); return checa(await chama('quiz_bib_apagar', { p_bib: b.id, p_segredo: b.segredo, p_id: id })); };

export const listarBancos = async tipo => { const b = bib(); return (await chama('quiz_banco_listar', { p_tipo: tipo, p_bib: b?.id ?? null, p_segredo: b?.segredo ?? null })).bancos; };
export const obterBanco = async id => { const b = bib(); return checa(await chama('quiz_banco_obter', { p_id: id, p_bib: b?.id ?? null, p_segredo: b?.segredo ?? null })); };
export const salvarBanco = async ({ titulo, tipo, itens, nivel, etiquetas }) => {
  const b = await garanteBib();
  return checa(await chama('quiz_banco_salvar', { p_bib: b.id, p_segredo: b.segredo, p_id: null, p_titulo: titulo, p_tipo: tipo, p_itens: itens, p_nivel: nivel || null, p_etiquetas: etiquetas || [] }));
};
export const apagarBanco = async id => { const b = bib(); return checa(await chama('quiz_banco_apagar', { p_bib: b.id, p_segredo: b.segredo, p_id: id })); };

const quando = iso => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

// Seção "Minha biblioteca": lista as atividades salvas e deixa abrir ou apagar. aoAbrir recebe a atividade completa.
export function painelBiblioteca(tipos, aoAbrir) {
  const corpo = h('div', { class: 'minhas' }); const msg = h('p', { class: 'nota', role: 'status' });
  const raiz = h('section', { class: 'cartao' }, h('h2', { text: 'MINHA BIBLIOTECA' }), corpo, msg);
  const carrega = async () => {
    corpo.replaceChildren(h('p', { class: 'nota', text: 'Carregando…' }));
    try {
      const l = await listarAtividades();
      corpo.replaceChildren(...(l.length ? l.map(a => h('div', { class: 'item-bib' },
        h('button', { type: 'button', class: 'abre', onclick: async () => { try { aoAbrir(await obterAtividade(a.id), a.id); } catch (e) { msg.textContent = e.message; } } },
          h('span', { text: a.titulo }), h('small', { text: `${tipos[a.tipo]?.nome ?? a.tipo} · ${a.n} · ${quando(a.atualizada_em)}` })),
        btn('APAGAR', async e => { e.currentTarget.disabled = true; try { await apagarAtividade(a.id); carrega(); } catch (er) { msg.textContent = er.message; } }, 'vazio pequeno', { 'aria-label': 'Apagar ' + a.titulo })))
        : [h('p', { class: 'nota', text: 'Nenhuma atividade salva ainda. No último passo de uma tarefa, toque em SALVAR NA BIBLIOTECA.' })]));
    } catch (e) { corpo.replaceChildren(h('p', { class: 'nota', text: e.message })); }
  };
  raiz.append(painelConta(carrega), recuperacao(carrega));
  if (sessao() && !bib()) ligarConta().then(carrega).catch(e => { msg.textContent = e.message; });
  else if (bib()) carrega(); else corpo.replaceChildren(h('p', { class: 'nota', text: 'Nenhuma atividade salva ainda. No último passo de uma tarefa, toque em SALVAR NA BIBLIOTECA.' }));
  return raiz;
}

// Código de recuperação: copiar para abrir a biblioteca em outro aparelho, ou colar o de outro aparelho aqui.
export function recuperacao(depois) {
  const ok = h('p', { class: 'nota', role: 'status' });
  const campo = h('input', { type: 'text', id: 'rec', autocomplete: 'off', spellcheck: 'false', placeholder: 'Cole aqui o código de outro aparelho' });
  return h('details', { class: 'dica' }, h('summary', { text: 'Usar em outro aparelho' }),
    h('p', { text: 'A biblioteca fica salva neste aparelho e também na nuvem. Para abrir no celular ou em outro computador, copie o código de recuperação e cole lá. Quem tem o código acessa a biblioteca, então guarde-o com cuidado.' }),
    h('div', { class: 'linha' }, btn('COPIAR MEU CÓDIGO', async () => { const c = codigoRecuperacao(); ok.textContent = !c ? 'Você ainda não salvou nada. Salve uma atividade primeiro.' : (await copia(c)) ? 'Código copiado.' : 'Não consegui copiar.'; }, 'vazio')),
    h('div', { class: 'campo', style: 'margin-top:12px' }, h('label', { for: 'rec', text: 'Tenho um código de outro aparelho' }), campo),
    btn('ABRIR BIBLIOTECA DESTE CÓDIGO', () => { try { usarCodigo(campo.value); ok.textContent = 'Pronto! Biblioteca aberta.'; campo.value = ''; depois?.(); } catch (e) { ok.textContent = e.message; } }, 'verde'), ok);
}

// Seleção de banco para um tipo: sorteia N itens e entrega as linhas. aoUsar(linhas:string[]).
export function caixaBancos(tipo, aoUsar, aoSalvar) {
  const lista = h('div', { class: 'minhas' }); const msg = h('p', { class: 'nota', role: 'status' });
  const qtd = h('select', { id: 'bq', 'aria-label': 'Quantos itens' }, [5, 10, 15, 20, 30].map(k => h('option', { value: k, selected: k === 10 ? '' : null }, k + ' itens')));
  const det = h('details', { class: 'dica' }, h('summary', { text: '📚 Usar um banco de itens' }),
    h('p', { text: 'Bancos prontos do Pico e os seus. Sorteio alguns itens e coloco no campo abaixo; você ainda pode editar.' }),
    h('div', { class: 'campo' }, h('label', { for: 'bq', text: 'Quantos itens sortear' }), qtd), lista, msg);
  let carregou = false;
  const carrega = async () => {
    lista.replaceChildren(h('p', { class: 'nota', text: 'Carregando…' }));
    try {
      const bs = await listarBancos(tipo);
      lista.replaceChildren(...(bs.length ? bs.map(b => h('div', { class: 'item-bib' },
        h('button', { type: 'button', class: 'abre', onclick: async () => {
          try { const d = await obterBanco(b.id); const ls2 = d.itens.split('\n').map(x => x.trim()).filter(Boolean); aoUsar(embaralha(ls2).slice(0, +qtd.value)); msg.textContent = `Adicionei ${Math.min(+qtd.value, ls2.length)} itens de "${b.titulo}".`; }
          catch (e) { msg.textContent = e.message; } } },
          h('span', { text: b.titulo + (b.meu ? ' (meu)' : '') }), h('small', { text: `${b.n} itens${b.nivel ? ' · ' + b.nivel : ''}` })),
        b.meu ? btn('APAGAR', async e => { e.currentTarget.disabled = true; try { await apagarBanco(b.id); carrega(); } catch (er) { msg.textContent = er.message; } }, 'vazio pequeno') : null))
        : [h('p', { class: 'nota', text: 'Ainda não há bancos para este tipo de atividade.' })]));
    } catch (e) { lista.replaceChildren(h('p', { class: 'nota', text: e.message })); }
  };
  det.addEventListener('toggle', () => { if (det.open && !carregou) { carregou = true; carrega(); } });
  det.recarregar = carrega;
  return det;
}

// "Entrar com e-mail": opcional. Manda um link e um código de 6 dígitos para o e-mail.
export function painelConta(depois) {
  const ok = h('p', { class: 'nota', role: 'status' });
  const caixa = h('div');
  const desenha = () => {
    const x = sessao();
    if (x) {
      caixa.replaceChildren(h('p', { text: 'Você entrou como ' + (x.email || 'professor') + '. Sua biblioteca está na conta e abre em qualquer aparelho.' }),
        btn('SAIR DA CONTA', () => { sair(); ok.textContent = 'Você saiu. Sua biblioteca continua na conta e volta quando você entrar de novo.'; desenha(); depois?.(); }, 'vazio'));
      return;
    }
    const email = h('input', { type: 'email', id: 'em', autocomplete: 'email', placeholder: 'seu@email.com' });
    const cod = h('input', { type: 'text', id: 'cd', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 8, placeholder: 'Código do e-mail' });
    const passo2 = h('div', { hidden: '' }, h('div', { class: 'campo' }, h('label', { for: 'cd', text: 'Digite o código que chegou no e-mail (ou toque no link do e-mail)' }), cod),
      btn('CONFIRMAR', async e => { const b = e.currentTarget; b.disabled = true; try { await confirmarCodigo(email.value.trim(), cod.value.trim()); await ligarConta(); ok.textContent = 'Pronto! Você entrou.'; desenha(); depois?.(); } catch (er) { ok.textContent = er.message; b.disabled = false; } }, 'verde'));
    caixa.replaceChildren(h('div', { class: 'campo' }, h('label', { for: 'em', text: 'Seu e-mail' }), email),
      btn('ENVIAR CÓDIGO', async e => { const b = e.currentTarget; if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { ok.textContent = 'Escreva um e-mail válido.'; return; } b.disabled = true; try { await enviarLink(email.value.trim()); ok.textContent = 'Enviei! Confira a caixa de entrada e o spam.'; passo2.hidden = false; cod.focus(); } catch (er) { ok.textContent = er.message; } b.disabled = false; }, 'vazio'), passo2);
  };
  desenha();
  return h('details', { class: 'dica', open: sessao() ? '' : null }, h('summary', { text: 'Entrar com e-mail (opcional)' }),
    h('p', { text: 'Sem conta tudo funciona. Entrando, sua biblioteca e seus bancos ficam ligados ao seu e-mail e abrem em qualquer aparelho, sem código para copiar. Não pedimos senha.' }), caixa, ok);
}
