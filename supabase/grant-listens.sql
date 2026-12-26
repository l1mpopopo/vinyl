-- Run this in the Supabase SQL editor.
-- The table exists, but the API roles have no table privileges.
-- This does not delete rows.

grant select, insert, update on table public.listens to authenticated;
