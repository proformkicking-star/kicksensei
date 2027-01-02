-- READ-ONLY CHECK (changes nothing): does the profiles.plan column have a rule that would
-- refuse the new plan name 'elite'? Run it and send Claude the result.
-- No rows = no rule, and 'elite' works as is.

select 'check rule' as kind, conname as name, pg_get_constraintdef(oid) as rule
from pg_constraint
where conrelid = 'public.profiles'::regclass and contype = 'c'
union all
select 'column type', column_name, data_type || ' / ' || udt_name
from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' and column_name = 'plan';
