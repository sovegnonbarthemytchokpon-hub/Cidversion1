-- Admin-only writer for the existing homepage_display_settings row.
-- No table or column is created or altered: the existing `sections` jsonb
-- array now also carries the Tableaux display tokens
-- ("tableaux:off:<feature_key>", "accueil:on:<feature_key>").
create or replace function public.admin_save_display_settings(target_sections jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  actor_id uuid := auth.uid();
  cleaned jsonb;
begin
  if actor_id is null
     or not exists (
       select 1 from public.user_roles
       where user_id = actor_id and role = 'admin'
     )
     and not exists (
       select 1 from public.admin_control_settings
       where id = true and principal_user_id = actor_id
     ) then
    raise exception 'Acces administrateur requis';
  end if;

  if target_sections is null or jsonb_typeof(target_sections) <> 'array' then
    raise exception 'Configuration d''affichage invalide';
  end if;

  select coalesce(jsonb_agg(distinct value), '[]'::jsonb)
    into cleaned
  from jsonb_array_elements_text(target_sections) as value
  where value ~ '^[a-z0-9:_-]{2,80}$';

  if jsonb_array_length(cleaned) > 200 then
    raise exception 'Configuration d''affichage trop longue';
  end if;

  insert into public.homepage_display_settings (id, sections, updated_by, updated_at)
  values (1, cleaned, actor_id, now())
  on conflict (id) do update
    set sections = excluded.sections,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'sections', cleaned, 'updated_at', now());
end;
$function$;

revoke all on function public.admin_save_display_settings(jsonb) from public, anon;
grant execute on function public.admin_save_display_settings(jsonb) to authenticated;
