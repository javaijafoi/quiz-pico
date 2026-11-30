-- Forca: o servidor guarda a palavra; o cliente manda as letras já tentadas e recebe o padrão revelado.
-- Sem estado: a mesma chamada com as mesmas letras dá sempre a mesma resposta.
create or replace function public.quiz_forca(p_jogada uuid, p_i int, p_letras text default '')
returns jsonb language plpgsql stable security definer set search_path = quiz, public as $$
declare
  j quiz.jogadas; t quiz.tarefas; w text; ch text; k int; padrao jsonb := '[]'::jsonb;
  ls text := quiz._norm(coalesce(p_letras, '')); erros int := 0; l text; achou boolean; completo boolean := true;
begin
  select * into j from quiz.jogadas where id = p_jogada;
  if not found then return jsonb_build_object('erro', 'jogada_invalida'); end if;
  select * into t from quiz.tarefas where codigo = j.codigo;
  if not found or t.expira_em < now() then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  if t.tipo <> 'forca' or p_i < 0 or p_i >= jsonb_array_length(t.perguntas) then return jsonb_build_object('erro', 'pergunta_invalida'); end if;
  w := t.perguntas -> p_i -> 'c' ->> 0;
  for k in 1..length(w) loop
    ch := substr(w, k, 1);
    if quiz._norm(ch) = '' then padrao := padrao || to_jsonb(ch);            -- espaço ou hífen: já aparece
    elsif position(quiz._norm(ch) in ls) > 0 then padrao := padrao || to_jsonb(ch);
    else padrao := padrao || 'null'::jsonb; completo := false; end if;
  end loop;
  for k in 1..length(ls) loop
    l := substr(ls, k, 1);
    if l <> ' ' then
      select exists (select 1 from generate_series(1, length(w)) g where quiz._norm(substr(w, g, 1)) = l) into achou;
      if not achou then erros := erros + 1; end if;
    end if;
  end loop;
  return jsonb_build_object('padrao', padrao, 'erros', erros, 'completo', completo);
end $$;
revoke all on function public.quiz_forca(uuid,int,text) from public;
grant execute on function public.quiz_forca(uuid,int,text) to anon, authenticated;
