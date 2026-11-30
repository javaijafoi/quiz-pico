-- Pico Quiz: conta opcional do professor (Supabase Auth por e-mail).
-- Sem conta tudo continua igual (código de recuperação). Com conta, a biblioteca é ligada ao usuário e
-- qualquer função da biblioteca passa a aceitar o login no lugar do segredo.
create unique index if not exists bibliotecas_user_uq on quiz.bibliotecas (user_id) where user_id is not null;

create or replace function quiz._bib_ok(p_bib uuid, p_segredo text) returns boolean
language sql security definer set search_path = quiz, extensions, public as $$
  select exists (select 1 from quiz.bibliotecas where id = p_bib and (
    (p_segredo is not null and segredo_hash = quiz._hash(p_segredo))
    or (auth.uid() is not null and user_id = auth.uid())));
$$;
revoke all on function quiz._bib_ok(uuid,text) from public;

-- Chamada logada: devolve a biblioteca da conta. Se vier uma biblioteca anônima com o segredo certo,
-- liga (ou junta) o conteúdo dela à conta.
create or replace function public.quiz_conta_entrar(p_bib uuid default null, p_segredo text default null) returns jsonb
language plpgsql security definer set search_path = quiz, extensions, public as $$
declare uid uuid := auth.uid(); e uuid; seg text;
begin
  if uid is null then return jsonb_build_object('erro', 'sem_login'); end if;
  select id into e from quiz.bibliotecas where user_id = uid order by criada_em limit 1;
  if p_bib is not null and p_segredo is not null and exists (
      select 1 from quiz.bibliotecas where id = p_bib and user_id is null and segredo_hash = quiz._hash(p_segredo)) then
    if e is null then
      update quiz.bibliotecas set user_id = uid, usada_em = now() where id = p_bib;
      return jsonb_build_object('id', p_bib, 'email', (select email from auth.users where id = uid));
    end if;
    update quiz.atividades set biblioteca = e where biblioteca = p_bib;
    update quiz.bancos set biblioteca = e where biblioteca = p_bib;
    delete from quiz.bibliotecas where id = p_bib;
  end if;
  if e is null then
    seg := encode(extensions.gen_random_bytes(12), 'hex');
    insert into quiz.bibliotecas (segredo_hash, user_id) values (quiz._hash(seg), uid) returning id into e;
  end if;
  update quiz.bibliotecas set usada_em = now() where id = e;
  return jsonb_build_object('id', e, 'email', (select email from auth.users where id = uid));
end $$;
revoke all on function public.quiz_conta_entrar(uuid,text) from public, anon;
grant execute on function public.quiz_conta_entrar(uuid,text) to authenticated;
