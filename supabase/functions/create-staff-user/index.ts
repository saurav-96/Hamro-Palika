// supabase/functions/create-staff-user/index.ts
// Hamro Palika: Edge Function to create a staff user (super_admin only)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_PERMISSIONS = new Set([
  'view_complaints',
  'manage_complaints',
  'update_status',
  'respond_citizens',
  'view_citizens',
  'manage_announcements',
  'access_analytics',
  'export_reports',
]);

const VALID_CATEGORIES = new Set([
  'roads',
  'water',
  'electricity',
  'education',
  'healthcare',
  'waste',
  'environment',
  'public_safety',
  'gov_services',
  'employment',
  'other',
]);

interface PermissionInput {
  permission: string;
  ward_number?: number | null;
  category?: string | null;
}

interface CreateStaffPayload {
  email: string;
  password: string;
  full_name: string;
  phone?: string | null;
  ward_number?: number | null;
  permissions?: PermissionInput[];
}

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
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      return jsonResponse({ error: 'Server configuration error' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header' }, 401);
    }

    // 1. Verify caller JWT using anon client with caller's Authorization header
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const {
      data: { user: caller },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !caller) {
      return jsonResponse({ error: 'Invalid or expired token' }, 401);
    }

    // 2. Initialize admin client and verify caller is an active super_admin
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });

    const { data: callerProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', caller.id)
      .single();

    if (profileError || !callerProfile) {
      return jsonResponse({ error: 'Caller profile not found' }, 403);
    }

    if (callerProfile.role !== 'super_admin' || !callerProfile.is_active) {
      return jsonResponse({ error: 'Forbidden: super_admin access required' }, 403);
    }

    // 3. Parse and validate request payload
    let payload: CreateStaffPayload;
    try {
      payload = await req.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    const email = payload.email?.trim().toLowerCase();
    const password = payload.password;
    const fullName = payload.full_name?.trim();
    const phone = payload.phone?.trim() || null;
    const wardNumber = payload.ward_number ?? null;
    const permissions = Array.isArray(payload.permissions) ? payload.permissions : [];

    if (!email || !email.includes('@')) {
      return jsonResponse({ error: 'Valid email is required' }, 400);
    }
    if (!password || password.length < 8) {
      return jsonResponse({ error: 'Password must be at least 8 characters' }, 400);
    }
    if (!fullName) {
      return jsonResponse({ error: 'full_name is required' }, 400);
    }
    if (
      wardNumber !== null &&
      (!Number.isInteger(wardNumber) || wardNumber < 1 || wardNumber > 35)
    ) {
      return jsonResponse({ error: 'ward_number must be an integer between 1 and 35' }, 400);
    }

    for (const perm of permissions) {
      if (!perm || !VALID_PERMISSIONS.has(perm.permission)) {
        return jsonResponse(
          { error: `Invalid permission: ${perm?.permission ?? 'unknown'}` },
          400
        );
      }
      if (
        perm.ward_number !== undefined &&
        perm.ward_number !== null &&
        (!Number.isInteger(perm.ward_number) || perm.ward_number < 1 || perm.ward_number > 35)
      ) {
        return jsonResponse(
          { error: `Invalid permission ward_number: ${perm.ward_number}` },
          400
        );
      }
      if (
        perm.category !== undefined &&
        perm.category !== null &&
        !VALID_CATEGORIES.has(perm.category)
      ) {
        return jsonResponse(
          { error: `Invalid permission category: ${perm.category}` },
          400
        );
      }
    }

    // 4. Create Auth user via Admin API
    const { data: createdAuth, error: createUserError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          phone,
          ward_number: wardNumber,
        },
      });

    if (createUserError || !createdAuth.user) {
      return jsonResponse(
        { error: createUserError?.message ?? 'Failed to create auth user' },
        400
      );
    }

    const newUserId = createdAuth.user.id;

    // 5. Update profiles row to role = 'staff' with staff details
    const { data: updatedProfile, error: updateProfileError } = await supabaseAdmin
      .from('profiles')
      .update({
        role: 'staff',
        full_name: fullName,
        phone,
        ward_number: wardNumber,
        is_active: true,
      })
      .eq('id', newUserId)
      .select('*')
      .single();

    if (updateProfileError) {
      await supabaseAdmin.auth.admin.deleteUser(newUserId);
      return jsonResponse(
        { error: `Failed to update staff profile: ${updateProfileError.message}` },
        500
      );
    }

    // 6. Insert staff_permissions rows
    let insertedPermissions: unknown[] = [];
    if (permissions.length > 0) {
      const permissionRows = permissions.map((p) => ({
        staff_id: newUserId,
        permission: p.permission,
        ward_number: p.ward_number ?? null,
        category: p.category ?? null,
      }));

      const { data: permData, error: permError } = await supabaseAdmin
        .from('staff_permissions')
        .insert(permissionRows)
        .select('*');

      if (permError) {
        await supabaseAdmin.auth.admin.deleteUser(newUserId);
        return jsonResponse(
          { error: `Failed to assign staff permissions: ${permError.message}` },
          500
        );
      }
      insertedPermissions = permData ?? [];
    }

    // 7. Log action to audit_logs
    await supabaseAdmin.from('audit_logs').insert({
      actor_id: caller.id,
      action: 'create_staff_user',
      entity_type: 'profile',
      entity_id: newUserId,
      metadata: {
        email,
        full_name: fullName,
        ward_number: wardNumber,
        permissions,
      },
    });

    return jsonResponse(
      {
        user: updatedProfile,
        permissions: insertedPermissions,
      },
      201
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: message }, 500);
  }
});
