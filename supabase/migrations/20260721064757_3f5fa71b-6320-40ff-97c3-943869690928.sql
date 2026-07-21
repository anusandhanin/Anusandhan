
create table if not exists public.raman_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  surface text,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz
);
create index if not exists raman_conversations_user_updated_idx
  on public.raman_conversations (user_id, updated_at desc);
grant select, insert, update, delete on public.raman_conversations to authenticated;
grant all on public.raman_conversations to service_role;
alter table public.raman_conversations enable row level security;
create policy "own conversations" on public.raman_conversations
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.raman_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.raman_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  context jsonb not null default '{}'::jsonb,
  tokens_prompt int,
  tokens_completion int,
  model text,
  provider text,
  created_at timestamptz not null default now()
);
create index if not exists raman_messages_conv_idx on public.raman_messages (conversation_id, created_at);
create index if not exists raman_messages_user_idx on public.raman_messages (user_id, created_at desc);
grant select, insert, update, delete on public.raman_messages to authenticated;
grant all on public.raman_messages to service_role;
alter table public.raman_messages enable row level security;
create policy "own messages" on public.raman_messages
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.raman_artifacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.raman_conversations(id) on delete set null,
  message_id uuid references public.raman_messages(id) on delete set null,
  kind text not null check (kind in ('note','flashcards','mindmap','infographic','quiz','summary','other')),
  title text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists raman_artifacts_user_idx on public.raman_artifacts (user_id, updated_at desc);
create index if not exists raman_artifacts_conv_idx on public.raman_artifacts (conversation_id);
grant select, insert, update, delete on public.raman_artifacts to authenticated;
grant all on public.raman_artifacts to service_role;
alter table public.raman_artifacts enable row level security;
create policy "own artifacts" on public.raman_artifacts
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.raman_rate_buckets (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket timestamptz not null,
  count int not null default 0,
  primary key (user_id, bucket)
);
grant select, insert, update, delete on public.raman_rate_buckets to authenticated;
grant all on public.raman_rate_buckets to service_role;
alter table public.raman_rate_buckets enable row level security;
create policy "own rate buckets" on public.raman_rate_buckets
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.raman_touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.raman_conversations
     set last_message_at = new.created_at, updated_at = now()
   where id = new.conversation_id;
  return new;
end $$;

drop trigger if exists raman_messages_touch on public.raman_messages;
create trigger raman_messages_touch
  after insert on public.raman_messages
  for each row execute function public.raman_touch_conversation();
