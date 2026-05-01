-- Create the public generated-asset bucket used by Chatty image acceptance.
-- Uploads go through the service-role client after project ownership checks.
-- GPT image responses can exceed 1 MB, so allow room for a single generated
-- sprite while still keeping a bounded object size.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'game-assets',
  'game-assets',
  true,
  10000000,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Private temporary previews are shown with signed URLs before acceptance.
-- Accepting a preview promotes it into the public game-assets bucket.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'image-previews',
  'image-previews',
  false,
  10000000,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
