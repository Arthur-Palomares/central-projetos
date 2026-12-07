-- Etapa 4: WhatsApp, só leitura.
--
-- whatsapp_conversas: as conversas que a ponte vê (só nome e id, sem conteúdo). O Arthur
--   libera as que entram na Central e diz de qual projeto, cliente e pessoa são.
--   ultima_*: a última mensagem da conversa, para o aviso de "sem resposta".
--   avisado_ate: a mensagem recebida mais recente que já gerou aviso (não repete).
-- mensagens_whatsapp: texto das conversas liberadas. Apagadas depois de 90 dias.
-- ponte_whatsapp: o último sinal de vida da ponte (uma linha só).
-- retornos.conversa_id / automatico: o retorno "sem resposta" criado sozinho pela ponte,
--   que se resolve sozinho quando o Arthur responde na conversa.
--
-- Quem grava é o servidor da Central (chave secreta), a partir do que a ponte entrega com
-- o token próprio dela. A ponte não tem a chave do Supabase.

create table public.whatsapp_conversas (
  id uuid primary key default gen_random_uuid(),
  jid text not null unique check (char_length(btrim(jid)) between 3 and 120),
  nome text,
  grupo boolean not null default false,
  liberada boolean not null default false,
  projeto_id uuid references public.projetos (id),
  cliente_id uuid,
  pessoa_id uuid references public.pessoas (id) on delete set null,
  avisar_sem_resposta boolean not null default true,
  ultima_em timestamptz,
  ultima_de_mim boolean,
  ultima_recebida_em timestamptz,
  avisado_ate timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (cliente_id, projeto_id) references public.clientes (id, projeto_id),
  check (cliente_id is null or projeto_id is not null),
  check (not liberada or projeto_id is not null)
);
create index on public.whatsapp_conversas (projeto_id);
create index on public.whatsapp_conversas (cliente_id);
create index on public.whatsapp_conversas (pessoa_id);
create index on public.whatsapp_conversas (liberada) where liberada;

create trigger whatsapp_conversas_atualizado before update on public.whatsapp_conversas
  for each row execute function public.tocar_atualizado_em();

create table public.mensagens_whatsapp (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.whatsapp_conversas (id) on delete cascade,
  mensagem_id text not null check (char_length(mensagem_id) between 1 and 200),
  de_mim boolean not null,
  autor text,
  texto text check (texto is null or char_length(texto) <= 20000),
  tipo text not null default 'texto' check (tipo in ('texto', 'audio', 'imagem', 'video', 'documento', 'figurinha', 'outro')),
  enviada_em timestamptz not null,
  criado_em timestamptz not null default now(),
  unique (conversa_id, mensagem_id)
);
create index on public.mensagens_whatsapp (conversa_id, enviada_em desc);
create index on public.mensagens_whatsapp (enviada_em);

create table public.ponte_whatsapp (
  id boolean primary key default true check (id),
  ultimo_pulso timestamptz,
  conectado boolean,
  versao text,
  detalhe jsonb,
  atualizado_em timestamptz not null default now()
);
insert into public.ponte_whatsapp (id) values (true);

create trigger ponte_whatsapp_atualizado before update on public.ponte_whatsapp
  for each row execute function public.tocar_atualizado_em();

alter table public.retornos
  add column conversa_id uuid references public.whatsapp_conversas (id) on delete set null,
  add column automatico boolean not null default false;
create index on public.retornos (conversa_id) where conversa_id is not null;

do $$
declare t text;
begin
  foreach t in array array['whatsapp_conversas', 'mensagens_whatsapp', 'ponte_whatsapp'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy dono on public.%I for all to authenticated using ((select privado.eh_dono())) with check ((select privado.eh_dono()))',
      t
    );
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
