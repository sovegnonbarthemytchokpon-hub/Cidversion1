-- Anticipation could only be bought after 16:00 (Africa/Abidjan).
--
-- The app and the subscription-access Edge Function let visitors anticipate
-- the next programme at any hour (the Anticipé view always offers the day
-- after the normal programme). The SQL purchase function and the window
-- trigger still refused every request made before 16:00 with
-- « Forfait hors de la fenêtre d'anticipation » / « Date hors de la fenêtre
-- d'anticipation ».
--
-- This migration only removes that hour condition from the function bodies.
-- The date window itself (day after the normal programme, within the
-- configured preview_days) is unchanged. No table or column is altered.
do $migration$
declare
  fn regprocedure;
  definition text;
  patched text;
begin
  foreach fn in array array[
    'public.purchase_feature_early_access(uuid,text,date,integer)'::regprocedure,
    'public.validate_feature_early_access_window()'::regprocedure
  ] loop
    definition := pg_get_functiondef(fn);
    patched := regexp_replace(
      definition,
      'if\s+extract\(hour from local_now\)\s*<\s*16\s+or\s+',
      'if ',
      'i'
    );
    if patched <> definition then
      execute patched;
    end if;
  end loop;
end;
$migration$;
