-- JN Barbeiro MVP - Supabase schema
-- Apply in Supabase SQL Editor before deploying to production.

create extension if not exists pgcrypto;

do $$ begin
  create type booking_status as enum ('Novo', 'Confirmado', 'Concluído', 'Cancelado');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  service text not null,
  booking_date date not null,
  booking_time text not null,
  notes text default '',
  status booking_status not null default 'Novo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_config (
  id text primary key default 'default',
  config jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id text primary key,
  name text not null,
  description text not null default '',
  price text not null default 'Sob consulta',
  duration text not null default 'A confirmar',
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_images (
  id text primary key,
  src text not null,
  title text not null,
  category text not null default 'corte',
  alt text not null default '',
  is_active boolean not null default true,
  is_hero boolean not null default false,
  display_order integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_created_at_idx on public.bookings (created_at desc);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_booking_date_idx on public.bookings (booking_date);
create index if not exists gallery_images_order_idx on public.gallery_images (display_order);

alter table public.bookings enable row level security;
alter table public.site_config enable row level security;
alter table public.services enable row level security;
alter table public.gallery_images enable row level security;

-- The app writes through SUPABASE_SERVICE_ROLE_KEY on the server.
-- Do not expose the service role key in client-side code.
