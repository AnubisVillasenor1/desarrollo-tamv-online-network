-- 0056: Bind governed MLOps model UUIDs to native trained artifact identifiers.
-- Nullable for legacy rows: legacy registrations without a verified native artifact
-- remain ineligible for production promotion and inference (fail-closed).
ALTER TABLE public.isabella_models
  ADD COLUMN IF NOT EXISTS native_model_id varchar(180);

CREATE UNIQUE INDEX IF NOT EXISTS idx_isabella_models_native_artifact
  ON public.isabella_models(native_model_id)
  WHERE native_model_id IS NOT NULL;

COMMENT ON COLUMN public.isabella_models.native_model_id IS
  'Exact model_id in isabella_ml_models. Distinct from isabella_models.id (governed UUID); required for new native model registrations.';
