import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL_ENV = "NEXT_PUBLIC_SUPABASE_URL";
const SUPABASE_SERVICE_ROLE_ENV = "SUPABASE_SERVICE_ROLE_KEY";

export function getSupabaseServiceRuntimeStatus(context = "Supabase service access") {
  const missingKeys = [
    !process.env[SUPABASE_URL_ENV]?.trim() ? SUPABASE_URL_ENV : "",
    !process.env[SUPABASE_SERVICE_ROLE_ENV]?.trim() ? SUPABASE_SERVICE_ROLE_ENV : "",
  ].filter(Boolean);

  if (missingKeys.length > 0) {
    return {
      ready: false,
      missingKeys,
      detail: `${context} is not configured yet. Add ${missingKeys.join(" and ")} in the server environment.`,
    };
  }

  return {
    ready: true,
    missingKeys,
    detail: `${context} is configured.`,
  };
}

export function buildSupabaseServiceClient() {
  const status = getSupabaseServiceRuntimeStatus();
  const supabaseUrl = process.env[SUPABASE_URL_ENV]?.trim();
  const serviceRoleKey = process.env[SUPABASE_SERVICE_ROLE_ENV]?.trim();

  if (!status.ready || !supabaseUrl || !serviceRoleKey) {
    throw new Error(status.detail);
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function tryBuildSupabaseServiceClient() {
  const status = getSupabaseServiceRuntimeStatus();
  if (!status.ready) return null;
  return buildSupabaseServiceClient();
}
