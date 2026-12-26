-- Profile photos: let each signed-in user upload and read files ONLY in their own folder of the
-- "avatars" bucket (avatars/<their user id>/...). Nobody can touch another user's folder.
--
-- Only needed if the app shows "Couldn't update your photo, please try again." after the fix.
--
-- ADD-ONLY: adds up to two storage policies if they aren't there yet. No tables, columns, files
-- or data are changed or removed. Existing policies stay as they are.

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'avatars: users upload to own folder') then
    create policy "avatars: users upload to own folder"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'avatars: users read own folder') then
    create policy "avatars: users read own folder"
      on storage.objects for select to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
end;
$$;
