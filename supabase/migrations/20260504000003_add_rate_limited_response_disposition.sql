-- Image preview rate-limit hits are user-visible AI outcomes. Classify them in
-- ai_interactions so admin review can count them alongside accepted,
-- rejected, and unsupported responses.

alter type public.response_disposition
  add value if not exists 'rate_limited';
