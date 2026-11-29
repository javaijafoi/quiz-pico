-- Pico Quiz: vários tipos de pergunta na mesma tarefa.
--   k = 'op'  : múltipla escolha (t, o[], c:int)           [padrão, igual ao que já existia]
--   k = 'dig' : resposta digitada (t, d?:dica, c:[aceitas]) [serve para anagrama e resposta curta]
create or replace function quiz._norm(t text) returns text
language sql immutable set search_path = public as $$
  select btrim(regexp_replace(
    lower(translate(coalesce(t,''), 'áàâãäÁÀÂÃÄéèêëÉÈÊËíìîïÍÌÎÏóòôõöÓÒÔÕÖúùûüÚÙÛÜçÇñÑ', 'aaaaaaaaaaeeeeeeeeiiiiiiiioooooooooouuuuuuuuccnn')),
    '[^a-z0-9 ]+', '', 'g'), ' ')
$$;

create or replace function public.quiz_criar(p_titulo text, p_tipo text, p_perguntas jsonb, p_config jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  cod text; tok text; tentativas int := 0; q jsonb; modo text; tempo int; k text;
begin
  perform quiz._purgar();
  if p_perguntas is null or jsonb_typeof(p_perguntas) <> 'array' then raise exception 'perguntas_invalidas'; end if;
  if jsonb_array_length(p_perguntas) < 1 or jsonb_array_length(p_perguntas) > 60 then raise exception 'quantidade_invalida'; end if;
  if length(coalesce(p_perguntas::text,'')) > 60000 then raise exception 'grande_demais'; end if;
  for q in select * from jsonb_array_elements(p_perguntas) loop
    k := coalesce(q->>'k', 'op');
    if length(coalesce(q->>'t','')) = 0 or length(q->>'t') > 400 then raise exception 'pergunta_invalida'; end if;
    if k = 'op' then
      if jsonb_typeof(q->'o') <> 'array' or jsonb_array_length(q->'o') < 2 or jsonb_array_length(q->'o') > 8
         or (q->>'c') is null or (q->>'c')::int < 0 or (q->>'c')::int >= jsonb_array_length(q->'o') then
        raise exception 'pergunta_invalida';
      end if;
    elsif k = 'dig' then
      if jsonb_typeof(q->'c') <> 'array' or jsonb_array_length(q->'c') < 1 or jsonb_array_length(q->'c') > 10
         or exists (select 1 from jsonb_array_elements_text(q->'c') a where quiz._norm(a) = '') then
        raise exception 'pergunta_invalida';
      end if;
    else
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
      values (cod, left(coalesce(nullif(trim(p_titulo),''),'Tarefa'), 80), left(coalesce(nullif(p_tipo,''),'lacuna'), 20),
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

create or replace function public.quiz_obter(p_codigo text)
returns jsonb language plpgsql security definer set search_path = quiz, public as $$
declare t quiz.tarefas;
begin
  select * into t from quiz.tarefas where codigo = upper(trim(p_codigo));
  if not found or t.expira_em < now() then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  return jsonb_build_object(
    'codigo', t.codigo, 'titulo', t.titulo, 'tipo', t.tipo, 'config', t.config,
    'encerrada', t.encerrada, 'expira_em', t.expira_em,
    'perguntas', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('k', coalesce(e->>'k','op'), 't', e->'t', 'o', e->'o', 'd', e->'d')))
                  from jsonb_array_elements(t.perguntas) e));
end $$;

-- A função antiga quiz_responder(uuid,int,int,int) continua existindo (só múltipla escolha); o cliente novo usa a v2.
create or replace function public.quiz_responder_v2(p_jogada uuid, p_i int, p_resp int, p_ms int, p_texto text default null)
returns jsonb language plpgsql security definer set search_path = quiz, public as $$
declare
  j quiz.jogadas; t quiz.tarefas; q jsonb; certa int; certa_txt text; ok boolean; tempo_ms int; ms int;
  base int; bonus int; ganho int; n int; k text; resp jsonb;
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
  k := coalesce(q->>'k', 'op');
  if k = 'dig' then
    certa_txt := q->'c'->>0;
    ok := p_texto is not null and exists (select 1 from jsonb_array_elements_text(q->'c') a where quiz._norm(a) = quiz._norm(p_texto));
    resp := to_jsonb(left(coalesce(p_texto, ''), 60));
  else
    certa := (q->>'c')::int;
    ok := (p_resp = certa);
    resp := to_jsonb(p_resp);
  end if;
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
  j.respostas := j.respostas || jsonb_build_array(jsonb_build_object('i', p_i, 'r', resp, 'ok', ok, 'p', ganho, 'ms', ms));
  j.final := (jsonb_array_length(j.respostas) >= n);
  update quiz.jogadas set respostas = j.respostas, pontos = j.pontos, acertos = j.acertos,
    streak = j.streak, tempo_ms = j.tempo_ms, final = j.final where id = j.id;
  return jsonb_strip_nulls(jsonb_build_object('ok', ok, 'certa', certa, 'certa_txt', certa_txt, 'ganho', ganho, 'pontos', j.pontos,
    'streak', j.streak, 'final', j.final));
end $$;

revoke all on function public.quiz_responder_v2(uuid,int,int,int,text) from public;
grant execute on function public.quiz_responder_v2(uuid,int,int,int,text) to anon, authenticated;
