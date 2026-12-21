create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- The first account ever created becomes the store admin.
create or replace function public.assign_first_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end;
$$;
revoke execute on function public.assign_first_admin() from public, anon, authenticated;
create trigger on_auth_user_created_assign_first_admin
  after insert on auth.users
  for each row execute function public.assign_first_admin();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  price numeric(10,2) not null check (price >= 0),
  original_price numeric(10,2) check (original_price is null or original_price >= 0),
  images text[] not null default '{}',
  category text not null check (category in ('fashion', 'electronics', 'home', 'beauty')),
  platform text not null check (platform in ('amazon', 'flipkart', 'meesho')),
  affiliate_url text not null check (affiliate_url ~* '^https?://' and char_length(affiliate_url) <= 2000),
  is_featured boolean not null default false,
  is_trending boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_created_at_idx on public.products (created_at desc, id);
create index products_category_idx on public.products (category);
create index products_platform_idx on public.products (platform);
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "Anyone can view products" on public.products
  for select to anon, authenticated using (true);
create policy "Admins can add products" on public.products
  for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can edit products" on public.products
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete products" on public.products
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 255),
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index contact_messages_created_at_idx on public.contact_messages (created_at desc);
grant select, delete on public.contact_messages to authenticated;
grant all on public.contact_messages to service_role;
alter table public.contact_messages enable row level security;
create policy "Admins can read contact messages" on public.contact_messages
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete contact messages" on public.contact_messages
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can upload product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can update product images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete product images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
