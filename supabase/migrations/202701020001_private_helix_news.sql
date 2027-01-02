create table public.helix_news (
 owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 articles jsonb not null check (jsonb_typeof(articles)='array' and jsonb_array_length(articles)<=50 and octet_length(articles::text)<=200000),
 updated_at timestamptz not null default now()
);
alter table public.helix_news enable row level security;
revoke all on public.helix_news from public,anon,authenticated;
grant select,insert(articles),update(articles,updated_at),delete on public.helix_news to authenticated;
create policy owner_news on public.helix_news for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create function public.sync_helix_news(items jsonb default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if items is not null then
   insert into public.helix_news(articles) values (items)
   on conflict(owner_id) do update set articles=excluded.articles,updated_at=now();
 end if;
 return coalesce((select articles from public.helix_news where owner_id=auth.uid()),'[]'::jsonb);
end;
$$;
revoke all on function public.sync_helix_news(jsonb) from public,anon;
grant execute on function public.sync_helix_news(jsonb) to authenticated;
