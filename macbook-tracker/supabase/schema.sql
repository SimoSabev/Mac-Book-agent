-- MacBook Deal Tracker — Supabase Schema
-- Run this in the Supabase SQL editor

-- Main offers table
create table if not exists offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  model text not null,           -- 'air' | 'pro' | 'unknown'
  chip text,                     -- 'm1' | 'm2' | 'm3' | 'm4' | 'm5'
  condition text not null,       -- 'new' | 'refurbished' | 'second-hand'
  price_eur numeric not null,
  price_original numeric,
  currency char(3),
  source text not null,
  source_url text not null,
  country char(2),
  grade text,
  ram_gb integer,
  storage_gb integer,
  screen_inch numeric,
  image_url text,
  in_stock boolean default true,
  scraped_at timestamptz default now(),
  created_at timestamptz default now()
);

-- Price history (for % below average calculation)
create table if not exists price_history (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  source_url text not null,
  price_eur numeric not null,
  recorded_at timestamptz default now()
);

-- Notification log (avoid duplicate alerts)
create table if not exists notifications_sent (
  id uuid primary key default gen_random_uuid(),
  offer_url text not null,
  price_eur numeric not null,
  sent_at timestamptz default now()
);

-- Indexes
create index if not exists offers_model_condition_chip on offers (model, condition, chip);
create index if not exists offers_price_eur on offers (price_eur);
create index if not exists offers_scraped_at on offers (scraped_at desc);
create index if not exists offers_source_url on offers (source_url);
create index if not exists price_history_source_url on price_history (source_url, recorded_at desc);
create index if not exists notifications_sent_url on notifications_sent (offer_url, sent_at desc);
