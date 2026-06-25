alter table if exists profiles
  add column if not exists display_name_updated_at timestamptz;
