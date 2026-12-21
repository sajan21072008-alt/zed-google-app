create policy "Anyone can view product images" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'product-images');