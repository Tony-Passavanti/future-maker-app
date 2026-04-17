-- Dev-only seed. Runs on `supabase db reset`. Do not run in production.

insert into public.consent_scope_catalog (scope_key, display_name, description, required_for, policy_version) values
  (
    'basic_analytics',
    'Basic usage analytics',
    'Anonymous session and feature usage data used to improve the product.',
    'core_platform',
    '1.0'
  ),
  (
    'ai_logging',
    'AI interaction logging',
    'Storing the text of prompts and AI responses to help your child learn and to improve the AI experience.',
    'ai_features',
    '1.0'
  ),
  (
    'research_use',
    'Anonymized research use',
    'Use of anonymized data for internal and published research on how children learn to use AI.',
    'research_program',
    '1.0'
  ),
  (
    'anonymized_sharing',
    'External research sharing',
    'Sharing anonymized data with vetted academic partners under data use agreements.',
    'external_research',
    '1.0'
  )
on conflict (scope_key) do nothing;
