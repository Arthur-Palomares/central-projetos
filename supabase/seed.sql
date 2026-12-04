-- Dados iniciais da Central. Pode rodar mais de uma vez (idempotente).

insert into public.projetos (slug, nome, sigla, cor, ordem, descricao) values
  ('iquattro',  'IQuattro',     'IQ', '#EA580C', 1, 'Flávio e Gustavo · demandas pelo Trello'),
  ('dominit',   'Dominit',      'D',  '#16A34A', 2, 'TI · Eduardo · WhatsApp'),
  ('injection', 'Injection',    'IN', '#7C3AED', 3, 'Sócio Marcos Brito · vários clientes'),
  ('legion',    'Legion Elite', 'LE', '#0891B2', 4, 'Rice Davidson · WhatsApp')
on conflict (slug) do update set
  nome = excluded.nome, sigla = excluded.sigla, cor = excluded.cor,
  ordem = excluded.ordem, descricao = excluded.descricao;

insert into public.clientes (projeto_id, slug, nome)
select p.id, c.slug, c.nome
from (values
  ('injection', 'injection-a', 'Cliente A'),
  ('injection', 'injection-b', 'Cliente B')
) as c (projeto, slug, nome)
join public.projetos p on p.slug = c.projeto
on conflict (slug) do nothing;

insert into public.pessoas (nome, projeto_id)
select v.nome, p.id
from (values
  ('Flávio', 'iquattro'),
  ('Gustavo', 'iquattro'),
  ('Eduardo', 'dominit'),
  ('Marcos Brito', 'injection'),
  ('Rice Davidson', 'legion')
) as v (nome, projeto)
join public.projetos p on p.slug = v.projeto
where not exists (
  select 1 from public.pessoas x where x.nome = v.nome and x.projeto_id = p.id
);
