-- Pico Quiz: biblioteca do professor (atividades salvas) e bancos de itens.
-- Sem login: a biblioteca é aberta por um código de recuperação "id.segredo" guardado no navegador.
-- Com login (fase seguinte): bibliotecas.user_id liga a biblioteca a uma conta.
-- Não mexe em quiz.tarefas, quiz.jogadas nem nas funções de jogo.

create table if not exists quiz.bibliotecas (
  id          uuid primary key default gen_random_uuid(),
  segredo_hash text not null,
  user_id     uuid,
  criada_em   timestamptz not null default now(),
  usada_em    timestamptz not null default now()
);

create table if not exists quiz.atividades (
  id          uuid primary key default gen_random_uuid(),
  biblioteca  uuid not null references quiz.bibliotecas(id) on delete cascade,
  titulo      text not null,
  tipo        text not null,
  texto       text not null default '',          -- o que o professor digitou (uma linha por item)
  perguntas   jsonb not null default '[]'::jsonb, -- formato final que vai para quiz_criar
  config      jsonb not null default '{}'::jsonb,
  criada_em   timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index if not exists atividades_bib_idx on quiz.atividades (biblioteca, atualizada_em desc);

create table if not exists quiz.bancos (
  id          uuid primary key default gen_random_uuid(),
  biblioteca  uuid references quiz.bibliotecas(id) on delete cascade, -- null = banco do Pico (público)
  titulo      text not null,
  tipo        text not null,                      -- mesmo id dos tipos de atividade (mc, vf, pares, dig, ana, forca)
  itens       text not null,                      -- uma linha por item, no formato do tipo
  nivel       text,
  etiquetas   text[] not null default '{}',
  publico     boolean not null default false,
  criada_em   timestamptz not null default now()
);
create index if not exists bancos_tipo_idx on quiz.bancos (tipo, publico);
create index if not exists bancos_bib_idx on quiz.bancos (biblioteca);

alter table quiz.bibliotecas enable row level security;
alter table quiz.atividades enable row level security;
alter table quiz.bancos enable row level security;

-- Confere o segredo; devolve true se a biblioteca existe e o segredo bate.
create or replace function quiz._bib_ok(p_bib uuid, p_segredo text) returns boolean
language sql security definer set search_path = quiz, extensions, public as $$
  select exists (select 1 from quiz.bibliotecas where id = p_bib and segredo_hash = quiz._hash(coalesce(p_segredo, '')));
$$;

create or replace function public.quiz_bib_criar() returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
declare seg text := encode(extensions.gen_random_bytes(12), 'hex'); novo uuid;
begin
  delete from quiz.bibliotecas where user_id is null and usada_em < now() - interval '365 days';
  if (select count(*) from quiz.bibliotecas) >= 20000 then raise exception 'sem_espaco'; end if;
  insert into quiz.bibliotecas (segredo_hash) values (quiz._hash(seg)) returning id into novo;
  return jsonb_build_object('id', novo, 'segredo', seg);
end $$;

create or replace function public.quiz_bib_salvar(p_bib uuid, p_segredo text, p_id uuid, p_titulo text, p_tipo text, p_texto text, p_perguntas jsonb, p_config jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
declare novo uuid;
begin
  if not quiz._bib_ok(p_bib, p_segredo) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if coalesce(trim(p_tipo), '') = '' or length(p_tipo) > 20 then raise exception 'tipo_invalido'; end if;
  if length(coalesce(p_texto, '')) > 20000 or length(coalesce(p_perguntas::text, '')) > 60000 then raise exception 'grande_demais'; end if;
  if p_perguntas is null or jsonb_typeof(p_perguntas) <> 'array' then raise exception 'perguntas_invalidas'; end if;
  update quiz.bibliotecas set usada_em = now() where id = p_bib;
  if p_id is not null then
    update quiz.atividades set titulo = left(coalesce(nullif(trim(p_titulo), ''), 'Atividade'), 80), tipo = p_tipo,
      texto = coalesce(p_texto, ''), perguntas = p_perguntas, config = coalesce(p_config, '{}'::jsonb), atualizada_em = now()
     where id = p_id and biblioteca = p_bib returning id into novo;
    if novo is not null then return jsonb_build_object('id', novo); end if;
  end if;
  if (select count(*) from quiz.atividades where biblioteca = p_bib) >= 100 then return jsonb_build_object('erro', 'biblioteca_cheia'); end if;
  insert into quiz.atividades (biblioteca, titulo, tipo, texto, perguntas, config)
  values (p_bib, left(coalesce(nullif(trim(p_titulo), ''), 'Atividade'), 80), p_tipo, coalesce(p_texto, ''), p_perguntas, coalesce(p_config, '{}'::jsonb))
  returning id into novo;
  return jsonb_build_object('id', novo);
end $$;

create or replace function public.quiz_bib_listar(p_bib uuid, p_segredo text) returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
begin
  if not quiz._bib_ok(p_bib, p_segredo) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  update quiz.bibliotecas set usada_em = now() where id = p_bib;
  return jsonb_build_object('atividades', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'tipo', a.tipo,
      'n', jsonb_array_length(a.perguntas), 'atualizada_em', a.atualizada_em) order by a.atualizada_em desc)
      from quiz.atividades a where a.biblioteca = p_bib), '[]'::jsonb));
end $$;

create or replace function public.quiz_bib_obter(p_bib uuid, p_segredo text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
declare a quiz.atividades;
begin
  if not quiz._bib_ok(p_bib, p_segredo) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  select * into a from quiz.atividades where id = p_id and biblioteca = p_bib;
  if not found then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  return jsonb_build_object('id', a.id, 'titulo', a.titulo, 'tipo', a.tipo, 'texto', a.texto, 'perguntas', a.perguntas, 'config', a.config);
end $$;

create or replace function public.quiz_bib_apagar(p_bib uuid, p_segredo text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
begin
  if not quiz._bib_ok(p_bib, p_segredo) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  delete from quiz.atividades where id = p_id and biblioteca = p_bib;
  return jsonb_build_object('ok', found);
end $$;

-- Bancos -----------------------------------------------------------------------
create or replace function public.quiz_banco_salvar(p_bib uuid, p_segredo text, p_id uuid, p_titulo text, p_tipo text, p_itens text,
  p_nivel text default null, p_etiquetas text[] default '{}')
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
declare novo uuid;
begin
  if not quiz._bib_ok(p_bib, p_segredo) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if coalesce(trim(p_titulo), '') = '' or coalesce(trim(p_itens), '') = '' then raise exception 'banco_vazio'; end if;
  if length(p_itens) > 20000 or length(coalesce(p_tipo, '')) not between 1 and 20 then raise exception 'grande_demais'; end if;
  update quiz.bibliotecas set usada_em = now() where id = p_bib;
  if p_id is not null then
    update quiz.bancos set titulo = left(trim(p_titulo), 80), tipo = p_tipo, itens = p_itens, nivel = left(p_nivel, 30),
      etiquetas = (select coalesce(array_agg(left(x.e, 24)), '{}') from (select e from unnest(coalesce(p_etiquetas, '{}')) e limit 8) x)
     where id = p_id and biblioteca = p_bib returning id into novo;
    if novo is not null then return jsonb_build_object('id', novo); end if;
  end if;
  if (select count(*) from quiz.bancos where biblioteca = p_bib) >= 50 then return jsonb_build_object('erro', 'biblioteca_cheia'); end if;
  insert into quiz.bancos (biblioteca, titulo, tipo, itens, nivel, etiquetas)
  values (p_bib, left(trim(p_titulo), 80), p_tipo, p_itens, left(p_nivel, 30),
          (select coalesce(array_agg(left(x.e, 24)), '{}') from (select e from unnest(coalesce(p_etiquetas, '{}')) e limit 8) x))
  returning id into novo;
  return jsonb_build_object('id', novo);
end $$;

-- Lista os bancos públicos do Pico e, com segredo, os da própria biblioteca. Não devolve os itens (use quiz_banco_obter).
create or replace function public.quiz_banco_listar(p_tipo text default null, p_bib uuid default null, p_segredo text default null) returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
declare meu boolean := p_bib is not null and quiz._bib_ok(p_bib, p_segredo);
begin
  return jsonb_build_object('bancos', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'titulo', b.titulo, 'tipo', b.tipo,
      'nivel', b.nivel, 'etiquetas', b.etiquetas, 'meu', b.biblioteca is not null,
      'n', array_length(regexp_split_to_array(trim(b.itens), E'\n'), 1)) order by (b.biblioteca is null), b.titulo)
      from quiz.bancos b
      where (p_tipo is null or b.tipo = p_tipo) and (b.publico or (meu and b.biblioteca = p_bib))), '[]'::jsonb));
end $$;

create or replace function public.quiz_banco_obter(p_id uuid, p_bib uuid default null, p_segredo text default null) returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
declare b quiz.bancos; meu boolean := p_bib is not null and quiz._bib_ok(p_bib, p_segredo);
begin
  select * into b from quiz.bancos where id = p_id and (publico or (meu and biblioteca = p_bib));
  if not found then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  return jsonb_build_object('id', b.id, 'titulo', b.titulo, 'tipo', b.tipo, 'itens', b.itens, 'nivel', b.nivel, 'etiquetas', b.etiquetas);
end $$;

create or replace function public.quiz_banco_apagar(p_bib uuid, p_segredo text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
begin
  if not quiz._bib_ok(p_bib, p_segredo) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  delete from quiz.bancos where id = p_id and biblioteca = p_bib;
  return jsonb_build_object('ok', found);
end $$;

do $$
declare f text;
begin
  foreach f in array array['quiz_bib_criar()','quiz_bib_salvar(uuid,text,uuid,text,text,text,jsonb,jsonb)','quiz_bib_listar(uuid,text)',
    'quiz_bib_obter(uuid,text,uuid)','quiz_bib_apagar(uuid,text,uuid)','quiz_banco_salvar(uuid,text,uuid,text,text,text,text,text[])',
    'quiz_banco_listar(text,uuid,text)','quiz_banco_obter(uuid,uuid,text)','quiz_banco_apagar(uuid,text,uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  revoke all on function quiz._bib_ok(uuid,text) from public;
end $$;
