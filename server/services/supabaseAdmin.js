import { createClient } from '@supabase/supabase-js';

let cachedAdminClient = null;
let cachedEnvSignature = '';

const isPlaceholder = (value) => {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  return (
    !trimmed ||
    trimmed.startsWith('your_') ||
    trimmed === 'undefined' ||
    trimmed === 'null'
  );
};

/**
 * Returns true if backend Supabase URL and service_role key are configured.
 */
export const isSupabaseAdminConfigured = () => {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return !isPlaceholder(url) && !isPlaceholder(serviceKey);
};

/**
 * Lazily returns a singleton Supabase admin client (server-side only).
 * Returns null if credentials are not configured.
 */
export const getSupabaseAdmin = () => {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (isPlaceholder(url) || isPlaceholder(serviceKey)) {
    return null;
  }

  const signature = `${url}::${serviceKey}`;
  if (cachedAdminClient && cachedEnvSignature === signature) {
    return cachedAdminClient;
  }

  cachedAdminClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  cachedEnvSignature = signature;
  return cachedAdminClient;
};

/**
 * Map a Postgres `waste_classes` row to the API JSON shape used across frontend & backend.
 */
export const mapRowToWasteClass = (row) => ({
  category: row.category || 'anorganik',
  description: row.description || '',
  recyclingPotential: Array.isArray(row.recycling_potential) ? row.recycling_potential : [],
  disposalGuide: row.disposal_guide || '-',
  environmentalImpact: row.environmental_impact || null,
  decompositionTime: row.decomposition_time || '-',
  economicValue: row.economic_value || 'Sedang',
  recyclingTips: Array.isArray(row.recycling_tips) ? row.recycling_tips : [],
  youtubeTutorials: Array.isArray(row.youtube_tutorials) ? row.youtube_tutorials : [],
});

/**
 * Fetch all waste classes from Supabase and return a dictionary keyed by `name`.
 */
export const fetchWasteClassesFromSupabase = async () => {
  const client = getSupabaseAdmin();
  if (!client) return null;

  const { data, error } = await client
    .from('waste_classes')
    .select('*')
    .order('name', { ascending: true });

  if (error) {
    throw new Error(`[Supabase] Failed to fetch waste_classes: ${error.message}`);
  }

  if (!data || data.length === 0) {
    return null;
  }

  const map = {};
  for (const row of data) {
    map[row.name] = mapRowToWasteClass(row);
  }
  return map;
};

/**
 * Update a waste class in Supabase `waste_classes`.
 */
export const updateWasteClassInSupabase = async (className, mergedData) => {
  const client = getSupabaseAdmin();
  if (!client) return null;

  const rowPayload = {
    name: className,
    category: mergedData.category,
    description: mergedData.description ?? '',
    recycling_potential: Array.isArray(mergedData.recyclingPotential) ? mergedData.recyclingPotential : [],
    disposal_guide: mergedData.disposalGuide ?? '-',
    environmental_impact: mergedData.environmentalImpact ?? null,
    decomposition_time: mergedData.decompositionTime ?? '-',
    economic_value: mergedData.economicValue ?? 'Sedang',
    recycling_tips: Array.isArray(mergedData.recyclingTips) ? mergedData.recyclingTips : [],
    youtube_tutorials: Array.isArray(mergedData.youtubeTutorials) ? mergedData.youtubeTutorials : [],
  };

  const { data, error } = await client
    .from('waste_classes')
    .upsert(rowPayload, { onConflict: 'name' })
    .select('*')
    .single();

  if (error) {
    throw new Error(`[Supabase] Failed to update waste_classes: ${error.message}`);
  }

  return mapRowToWasteClass(data);
};

/**
 * Fetch all scan history records from Supabase for Admin Stats & Audit.
 */
export const fetchAllScanHistoryFromSupabase = async () => {
  const client = getSupabaseAdmin();
  if (!client) return null;

  const { data, error } = await client
    .from('scan_history')
    .select('id, user_id, timestamp, image_base_64, result')
    .order('timestamp', { ascending: false });

  if (error) {
    throw new Error(`[Supabase] Failed to fetch scan_history: ${error.message}`);
  }

  return (data || []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    timestamp: row.timestamp,
    imageBase64: row.image_base_64,
    result: row.result,
  }));
};

/**
 * Delete a scan history item from Supabase by ID (returns true if at least 1 row deleted).
 */
export const deleteScanHistoryFromSupabase = async (id) => {
  const client = getSupabaseAdmin();
  if (!client) return null;

  const { data, error } = await client
    .from('scan_history')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) {
    throw new Error(`[Supabase] Failed to delete scan_history: ${error.message}`);
  }

  return Array.isArray(data) && data.length > 0;
};

/**
 * Fetch all user feedback rows from Supabase for Admin Feedback Tab.
 */
export const fetchAllFeedbackFromSupabase = async () => {
  const client = getSupabaseAdmin();
  if (!client) return null;

  const { data, error } = await client
    .from('user_feedback')
    .select('user_id, rating, feedback_message, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`[Supabase] Failed to fetch user_feedback: ${error.message}`);
  }

  return (data || []).map((row) => ({
    userId: row.user_id,
    rating: row.rating,
    feedbackMessage: row.feedback_message,
    createdAt: row.created_at,
  }));
};
