-- Chatty can now decline unsupported edit requests without treating them as
-- errors. Keep those attempts in ai_interactions so product analytics can see
-- what kids asked for without implying an edit was accepted.

alter type public.response_disposition
  add value if not exists 'unsupported';
