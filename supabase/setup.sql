-- ==========================================================
-- Lumen Crédito · estrutura do banco de dados (Supabase)
-- Cole tudo no Supabase → SQL Editor → New query → Run.
-- Pode rodar mais de uma vez sem problema.
-- ==========================================================

-- Perfis: quem pode acessar o sistema (ligado ao login do Supabase)
create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  usuario text not null unique,
  papel text not null default 'funcionario' check (papel in ('admin', 'funcionario')),
  criado_em timestamptz not null default now()
);

-- Fichas de clientes (com o empréstimo e as parcelas)
create table if not exists public.clientes (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Configurações da empresa (uma linha só)
create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  dados jsonb not null
);

-- Funções auxiliares de permissão
create or replace function public.eh_membro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid());
$$;

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin');
$$;

-- Usada na tela inicial para saber se é o primeiro acesso
create or replace function public.tem_usuarios() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis);
$$;
grant execute on function public.tem_usuarios() to anon, authenticated;

-- Administrador redefine a senha de um funcionário
create or replace function public.definir_senha(uid uuid, senha text) returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores podem redefinir senhas.'; end if;
  if length(senha) < 6 then raise exception 'A senha precisa ter ao menos 6 caracteres.'; end if;
  update auth.users set encrypted_password = extensions.crypt(senha, extensions.gen_salt('bf')), updated_at = now()
  where id = uid;
end;
$$;

-- Administrador remove o acesso de um funcionário
create or replace function public.remover_usuario(uid uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.eh_admin() then raise exception 'Apenas administradores podem remover usuários.'; end if;
  if uid = auth.uid() then raise exception 'Você não pode remover a si mesmo.'; end if;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.definir_senha(uuid, text) from anon;
revoke execute on function public.remover_usuario(uuid) from anon;

-- Segurança por linha (RLS): só quem tem perfil acessa os dados
alter table public.perfis enable row level security;
alter table public.clientes enable row level security;
alter table public.config enable row level security;

drop policy if exists perfis_ler on public.perfis;
drop policy if exists perfis_criar on public.perfis;
drop policy if exists perfis_editar on public.perfis;
drop policy if exists perfis_apagar on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated
  using (public.eh_membro() or id = auth.uid());
create policy perfis_criar on public.perfis for insert to authenticated
  with check (public.eh_admin() or (id = auth.uid() and papel = 'admin' and not public.tem_usuarios()));
create policy perfis_editar on public.perfis for update to authenticated
  using (public.eh_admin()) with check (public.eh_admin());
create policy perfis_apagar on public.perfis for delete to authenticated
  using (public.eh_admin());

drop policy if exists clientes_ler on public.clientes;
drop policy if exists clientes_criar on public.clientes;
drop policy if exists clientes_editar on public.clientes;
drop policy if exists clientes_apagar on public.clientes;
create policy clientes_ler on public.clientes for select to authenticated using (public.eh_membro());
create policy clientes_criar on public.clientes for insert to authenticated with check (public.eh_membro());
create policy clientes_editar on public.clientes for update to authenticated using (public.eh_membro()) with check (public.eh_membro());
create policy clientes_apagar on public.clientes for delete to authenticated using (public.eh_admin());

drop policy if exists config_ler on public.config;
drop policy if exists config_criar on public.config;
drop policy if exists config_editar on public.config;
create policy config_ler on public.config for select to authenticated using (public.eh_membro());
create policy config_criar on public.config for insert to authenticated with check (public.eh_admin());
create policy config_editar on public.config for update to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- Atualização em tempo real entre os aparelhos
do $$
declare t text;
begin
  foreach t in array array['clientes', 'config', 'perfis'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
