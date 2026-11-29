-- Pico Quiz: schema quiz + funções public.quiz_* (SECURITY DEFINER, sem login).
-- Tarefas vivem 24 h. As respostas certas nunca saem para o aluno.
create schema if not exists quiz;
create extension if not exists pgcrypto with schema extensions;

create table if not exists quiz.tarefas (
  codigo      text primary key check (codigo ~ '^[A-Z2-9]{4}$'),
  titulo      text not null,
  tipo        text not null default 'lacuna',
  perguntas   jsonb not null,           -- [{t, o:[...], c:int}]
  config      jsonb not null default '{}'::jsonb,
  token_hash  text not null,
  encerrada   boolean not null default false,
  criada_em   timestamptz not null default now(),
  expira_em   timestamptz not null default now() + interval '24 hours'
);

create table if not exists quiz.jogadas (
  id          uuid primary key default gen_random_uuid(),
  codigo      text not null references quiz.tarefas(codigo) on delete cascade,
  apelido     text not null,
  respostas   jsonb not null default '[]'::jsonb,  -- [{i, r, ok, p, ms}]
  pontos      int not null default 0,
  acertos     int not null default 0,
  streak      int not null default 0,
  tempo_ms    int not null default 0,
  final       boolean not null default false,
  criada_em   timestamptz not null default now()
);
create unique index if not exists jogadas_apelido_uq on quiz.jogadas (codigo, lower(apelido));
create index if not exists jogadas_codigo_idx on quiz.jogadas (codigo);

alter table quiz.tarefas enable row level security;
alter table quiz.jogadas enable row level security;

create or replace function quiz._hash(t text) returns text
language sql immutable set search_path = extensions, public as $$
  select encode(extensions.digest(t, 'sha256'), 'hex')
$$;

create or replace function quiz._purgar() returns void
language sql security definer set search_path = quiz, public as $$
  delete from quiz.tarefas where expira_em < now();
$$;

-- Criar tarefa --------------------------------------------------------------
create or replace function public.quiz_criar(p_titulo text, p_tipo text, p_perguntas jsonb, p_config jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  cod text; tok text; tentativas int := 0; q jsonb; modo text; tempo int;
begin
  perform quiz._purgar();
  if p_perguntas is null or jsonb_typeof(p_perguntas) <> 'array' then raise exception 'perguntas_invalidas'; end if;
  if jsonb_array_length(p_perguntas) < 1 or jsonb_array_length(p_perguntas) > 60 then raise exception 'quantidade_invalida'; end if;
  if length(coalesce(p_perguntas::text,'')) > 60000 then raise exception 'grande_demais'; end if;
  for q in select * from jsonb_array_elements(p_perguntas) loop
    if jsonb_typeof(q->'o') <> 'array' or jsonb_array_length(q->'o') < 2 or jsonb_array_length(q->'o') > 8
       or (q->>'c') is null or (q->>'c')::int < 0 or (q->>'c')::int >= jsonb_array_length(q->'o')
       or length(coalesce(q->>'t','')) = 0 then
      raise exception 'pergunta_invalida';
    end if;
  end loop;
  modo := case when p_config->>'modo' = 'calmo' then 'calmo' else 'velocidade' end;
  tempo := least(greatest(coalesce((p_config->>'tempo')::int, 20), 5), 120);
  tok := encode(extensions.gen_random_bytes(12), 'hex');
  loop
    cod := '';
    for i in 1..4 loop
      cod := cod || substr(alfabeto, 1 + floor(random()*length(alfabeto))::int, 1);
    end loop;
    begin
      insert into quiz.tarefas (codigo, titulo, tipo, perguntas, config, token_hash)
      values (cod, left(coalesce(nullif(trim(p_titulo),''),'Tarefa'), 80), coalesce(nullif(p_tipo,''),'lacuna'),
              p_perguntas, jsonb_build_object('modo', modo, 'tempo', tempo), quiz._hash(tok));
      exit;
    exception when unique_violation then
      tentativas := tentativas + 1;
      if tentativas > 40 then raise exception 'sem_codigo'; end if;
    end;
  end loop;
  return jsonb_build_object('codigo', cod, 'token', tok,
    'expira_em', (select expira_em from quiz.tarefas where codigo = cod));
end $$;

-- Obter tarefa (sem respostas) ---------------------------------------------
create or replace function public.quiz_obter(p_codigo text)
returns jsonb language plpgsql security definer set search_path = quiz, public as $$
declare t quiz.tarefas;
begin
  select * into t from quiz.tarefas where codigo = upper(trim(p_codigo));
  if not found or t.expira_em < now() then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  return jsonb_build_object(
    'codigo', t.codigo, 'titulo', t.titulo, 'tipo', t.tipo, 'config', t.config,
    'encerrada', t.encerrada, 'expira_em', t.expira_em,
    'perguntas', (select jsonb_agg(jsonb_build_object('t', e->'t', 'o', e->'o')) from jsonb_array_elements(t.perguntas) e));
end $$;

-- Entrar ---------------------------------------------------------------------
create or replace function public.quiz_entrar(p_codigo text, p_apelido text)
returns jsonb language plpgsql security definer set search_path = quiz, public as $$
declare t quiz.tarefas; jid uuid; ap text := left(trim(p_apelido), 20);
begin
  select * into t from quiz.tarefas where codigo = upper(trim(p_codigo));
  if not found or t.expira_em < now() then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  if t.encerrada then return jsonb_build_object('erro', 'encerrada'); end if;
  if length(ap) < 1 then return jsonb_build_object('erro', 'apelido_vazio'); end if;
  if (select count(*) from quiz.jogadas where codigo = t.codigo) >= 500 then return jsonb_build_object('erro', 'lotada'); end if;
  begin
    insert into quiz.jogadas (codigo, apelido) values (t.codigo, ap) returning id into jid;
  exception when unique_violation then
    return jsonb_build_object('erro', 'apelido_em_uso');
  end;
  return jsonb_build_object('jogada', jid);
end $$;

-- Responder ------------------------------------------------------------------
create or replace function public.quiz_responder(p_jogada uuid, p_i int, p_resp int, p_ms int)
returns jsonb language plpgsql security definer set search_path = quiz, public as $$
declare
  j quiz.jogadas; t quiz.tarefas; q jsonb; certa int; ok boolean; tempo_ms int; ms int;
  base int; bonus int; ganho int; n int;
begin
  select * into j from quiz.jogadas where id = p_jogada for update;
  if not found then return jsonb_build_object('erro', 'jogada_invalida'); end if;
  select * into t from quiz.tarefas where codigo = j.codigo;
  if not found or t.expira_em < now() then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  n := jsonb_array_length(t.perguntas);
  if p_i < 0 or p_i >= n then return jsonb_build_object('erro', 'pergunta_invalida'); end if;
  if exists (select 1 from jsonb_array_elements(j.respostas) r where (r->>'i')::int = p_i) then
    return jsonb_build_object('erro', 'ja_respondida');
  end if;
  q := t.perguntas -> p_i;
  certa := (q->>'c')::int;
  ok := (p_resp = certa);
  tempo_ms := (t.config->>'tempo')::int * 1000;
  ms := least(greatest(coalesce(p_ms, tempo_ms), 300), tempo_ms);
  if ok then
    base := case when t.config->>'modo' = 'calmo' then 1000
                 else round(1000 * (1 - (ms::numeric / tempo_ms) / 2))::int end;
    bonus := least(j.streak, 5) * 50;
    ganho := base + bonus;
    j.streak := j.streak + 1; j.acertos := j.acertos + 1;
  else
    ganho := 0; j.streak := 0;
  end if;
  j.pontos := j.pontos + ganho;
  j.tempo_ms := j.tempo_ms + ms;
  j.respostas := j.respostas || jsonb_build_array(jsonb_build_object('i', p_i, 'r', p_resp, 'ok', ok, 'p', ganho, 'ms', ms));
  j.final := (jsonb_array_length(j.respostas) >= n);
  update quiz.jogadas set respostas = j.respostas, pontos = j.pontos, acertos = j.acertos,
    streak = j.streak, tempo_ms = j.tempo_ms, final = j.final where id = j.id;
  return jsonb_build_object('ok', ok, 'certa', certa, 'ganho', ganho, 'pontos', j.pontos,
    'streak', j.streak, 'final', j.final);
end $$;

-- Ranking --------------------------------------------------------------------
create or replace function public.quiz_ranking(p_codigo text, p_jogada uuid default null)
returns jsonb language plpgsql security definer set search_path = quiz, public as $$
declare cod text := upper(trim(p_codigo)); eu jsonb := null; r record;
begin
  if not exists (select 1 from quiz.tarefas where codigo = cod and expira_em >= now()) then
    return jsonb_build_object('erro', 'nao_encontrada');
  end if;
  if p_jogada is not null then
    select jsonb_build_object('apelido', x.apelido, 'pontos', x.pontos, 'acertos', x.acertos, 'pos', x.pos) into eu
    from (select id, apelido, pontos, acertos, rank() over (order by pontos desc, tempo_ms asc) as pos
          from quiz.jogadas where codigo = cod and final) x where x.id = p_jogada;
  end if;
  return jsonb_build_object(
    'total', (select count(*) from quiz.jogadas where codigo = cod and final),
    'eu', eu,
    'top', coalesce((select jsonb_agg(jsonb_build_object('apelido', y.apelido, 'pontos', y.pontos, 'acertos', y.acertos) order by y.pontos desc, y.tempo_ms asc)
             from (select * from quiz.jogadas where codigo = cod and final order by pontos desc, tempo_ms asc limit 10) y), '[]'::jsonb));
end $$;

-- Painel do professor ----------------------------------------------------------
create or replace function public.quiz_painel(p_codigo text, p_token text)
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
declare t quiz.tarefas;
begin
  select * into t from quiz.tarefas where codigo = upper(trim(p_codigo));
  if not found or t.expira_em < now() then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  if t.token_hash <> quiz._hash(coalesce(p_token,'')) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'codigo', t.codigo, 'titulo', t.titulo, 'tipo', t.tipo, 'config', t.config,
    'encerrada', t.encerrada, 'expira_em', t.expira_em, 'perguntas', t.perguntas,
    'jogadas', coalesce((select jsonb_agg(jsonb_build_object('apelido', j.apelido, 'pontos', j.pontos,
        'acertos', j.acertos, 'tempo_ms', j.tempo_ms, 'final', j.final, 'respostas', j.respostas)
        order by j.pontos desc, j.tempo_ms asc) from quiz.jogadas j where j.codigo = t.codigo), '[]'::jsonb));
end $$;

create or replace function public.quiz_encerrar(p_codigo text, p_token text, p_encerrada boolean default true)
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
begin
  update quiz.tarefas set encerrada = p_encerrada
   where codigo = upper(trim(p_codigo)) and token_hash = quiz._hash(coalesce(p_token,'')) and expira_em >= now();
  return jsonb_build_object('ok', found);
end $$;

create or replace function public.quiz_apagar(p_codigo text, p_token text)
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
begin
  delete from quiz.tarefas where codigo = upper(trim(p_codigo)) and token_hash = quiz._hash(coalesce(p_token,''));
  return jsonb_build_object('ok', found);
end $$;

do $$
declare f text;
begin
  foreach f in array array['quiz_criar(text,text,jsonb,jsonb)','quiz_obter(text)','quiz_entrar(text,text)',
    'quiz_responder(uuid,int,int,int)','quiz_ranking(text,uuid)','quiz_painel(text,text)',
    'quiz_encerrar(text,text,boolean)','quiz_apagar(text,text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
