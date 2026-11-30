-- Imagem opcional por pergunta (q.i = data URL JPEG reduzida), guardada dentro da tarefa e apagada com ela em 24 h.
create or replace function public.quiz_criar(p_titulo text, p_tipo text, p_perguntas jsonb, p_config jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = quiz, extensions, public as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  cod text; tok text; tentativas int := 0; q jsonb; modo text; tempo int; k text;
begin
  perform quiz._purgar();
  if p_perguntas is null or jsonb_typeof(p_perguntas) <> 'array' then raise exception 'perguntas_invalidas'; end if;
  if jsonb_array_length(p_perguntas) < 1 or jsonb_array_length(p_perguntas) > 60 then raise exception 'quantidade_invalida'; end if;
  if length(coalesce(p_perguntas::text,'')) > 1500000 then raise exception 'grande_demais'; end if;
  for q in select * from jsonb_array_elements(p_perguntas) loop
    k := coalesce(q->>'k', 'op');
    if q ? 'i' and (jsonb_typeof(q->'i') <> 'string' or left(q->>'i', 23) <> 'data:image/jpeg;base64,' or length(q->>'i') > 80000 or (q->>'i') ~ '[^A-Za-z0-9+/=:;,a-z]') then raise exception 'pergunta_invalida'; end if;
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
    elsif k = 'card' then
      if length(coalesce(q->>'b','')) = 0 or length(q->>'b') > 200 then raise exception 'pergunta_invalida'; end if;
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
    'perguntas', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('k', coalesce(e->>'k','op'), 't', e->'t', 'o', e->'o', 'd', e->'d', 'b', e->'b', 'i', e->'i')))
                  from jsonb_array_elements(t.perguntas) e));
end $$;

