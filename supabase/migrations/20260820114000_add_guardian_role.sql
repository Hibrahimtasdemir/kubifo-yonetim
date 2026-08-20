-- Guardian / parent portal foundation
-- PostgreSQL enum value must be committed before it is used by later migrations.

alter type public.app_user_role
  add value if not exists 'guardian';