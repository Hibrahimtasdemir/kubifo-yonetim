begin;

create table public.expense_documents (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null
    references public.expenses(id)
    on delete cascade,
  storage_bucket text not null default 'expense-receipts',
  storage_path text not null,
  original_file_name text not null,
  content_type text not null,
  size_bytes bigint not null,
  uploaded_by_user_id uuid
    references auth.users(id)
    on delete set null,
  created_at timestamp with time zone not null default now(),
  constraint expense_documents_storage_bucket_check
    check (storage_bucket = 'expense-receipts'),
  constraint expense_documents_storage_path_key
    unique (storage_path),
  constraint expense_documents_original_file_name_length_check
    check (
      char_length(original_file_name) between 1 and 180
    ),
  constraint expense_documents_content_type_check
    check (
      content_type = any (
        array[
          'application/pdf'::text,
          'image/jpeg'::text,
          'image/png'::text
        ]
      )
    ),
  constraint expense_documents_size_bytes_check
    check (
      size_bytes > 0
      and size_bytes <= 4194304
    )
);

comment on table public.expense_documents is
  'Giderlere bağlı özel PDF, JPG ve PNG belge metadata kayıtları. Dosya içerikleri private Supabase Storage bucket içinde tutulur.';

comment on column public.expense_documents.storage_path is
  'Private expense-receipts bucket içindeki tahmin edilemez nesne yolu.';

comment on column public.expense_documents.original_file_name is
  'Yetkili kullanıcıya gösterilecek temizlenmiş özgün dosya adı. Audit metadata içine yazılmaz.';

create index expense_documents_expense_id_created_at_idx
  on public.expense_documents (
    expense_id,
    created_at desc
  );

create index expense_documents_uploaded_by_user_id_idx
  on public.expense_documents (uploaded_by_user_id)
  where uploaded_by_user_id is not null;

alter table public.expense_documents
  enable row level security;

revoke all on table public.expense_documents
  from public, anon, authenticated;

grant all on table public.expense_documents
  to service_role;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'expense-receipts',
  'expense-receipts',
  false,
  4194304,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png'
  ]::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;
