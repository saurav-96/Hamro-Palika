// supabase/functions/register-citizen/index.ts
// Hamro Palika: Public Citizen Registration Edge Function (instant email/password, no OTP)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface RegisterCitizenPayload {
  email: string;
  password: string;
  full_name: string;
  ward_number?: number | null;
  address?: string | null;
  phone?: string | null;
  gender?: string | null;
}

const VALID_GENDERS = new Set(['female', 'male', 'other', 'prefer_not_to_say']);

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return jsonResponse({ error: 'Server configuration error' }, 500);
    }

    let payload: RegisterCitizenPayload;
    try {
      payload = await req.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    const email = payload.email?.trim().toLowerCase();
    const password = payload.password;
    const fullName = payload.full_name?.trim();
    const address = payload.address?.trim() || null;
    const phone = payload.phone?.trim() || null;
    const gender = payload.gender?.trim() || null;
    const wardNumber =
      payload.ward_number === undefined || payload.ward_number === null
        ? null
        : Number(payload.ward_number);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
    }
    if (!password || password.length < 8) {
      return jsonResponse({ error: 'Password must be at least 8 characters long.' }, 400);
    }
    if (!fullName || fullName.length < 2) {
      return jsonResponse({ error: 'Full name is required.' }, 400);
    }
    if (
      wardNumber !== null &&
      (!Number.isInteger(wardNumber) || wardNumber < 1 || wardNumber > 35)
    ) {
      return jsonResponse({ error: 'Ward number must be between 1 and 35.' }, 400);
    }
    if (gender !== null && !VALID_GENDERS.has(gender)) {
      return jsonResponse({ error: 'Invalid gender selection.' }, 400);
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });

    // Always create as confirmed citizen (no OTP / no email rate limit; trigger enforces role = 'citizen')
    const { data: created, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          ward_number: wardNumber,
          address,
          phone,
          gender,
        },
      });

    if (createError || !created.user) {
      const msg = createError?.message ?? 'Unable to create account.';
      const isDuplicate = /already|exists|registered/i.test(msg);
      return jsonResponse(
        {
          error: isDuplicate
            ? 'An account with this email already exists. Please log in instead.'
            : msg,
        },
        isDuplicate ? 409 : 400
      );
    }

    // Ensure profile fields are synced and strictly role = 'citizen'
    await supabaseAdmin
      .from('profiles')
      .update({
        full_name: fullName,
        ward_number: wardNumber,
        address,
        phone,
        gender,
        role: 'citizen',
        is_active: true,
      })
      .eq('id', created.user.id);

    return jsonResponse(
      {
        user_id: created.user.id,
        email: created.user.email,
      },
      201
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: message }, 500);
  }
});
