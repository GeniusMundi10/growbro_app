import { google } from 'googleapis';
import { supabase } from '@/lib/supabase';
import type { SupabaseClient } from '@supabase/supabase-js';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;

export interface GoogleSheetsIntegration {
  id: string;
  user_id: string;
  ai_id: string;
  access_token: string;
  refresh_token: string;
  token_expiry: string;
  spreadsheet_id: string | null;
  spreadsheet_name: string | null;
  worksheet_id: string | null;
  worksheet_name: string | null;
  header_config: string[] | null;
  sync_enabled: boolean;
  auto_append_leads: boolean;
  auto_update_leads: boolean;
}

type AuthorizedClients = {
  sheets: ReturnType<typeof google.sheets>;
  drive: ReturnType<typeof google.drive>;
  oauth2: InstanceType<typeof google.auth.OAuth2>;
};

const DEFAULT_SPREADSHEET_TITLE = 'GrowBro Sales Leads';
const DEFAULT_WORKSHEET_TITLE = 'Leads';

export const DEFAULT_HEADER_COLUMNS = [
  'Lead Name',
  'Email',
  'Phone',
  'AI Name',
  'Source',
  'Tags',
  'Created At',
  'Last Updated',
];

function createOAuthClient() {
  return new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET);
}

function headersMatch(expected: string[], actual: string[]) {
  if (expected.length !== actual.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (expected[i].trim() !== actual[i].trim()) {
      return false;
    }
  }
  return true;
}

export async function refreshTokenIfNeeded(
  integration: GoogleSheetsIntegration,
  authenticatedSupabase?: SupabaseClient
) {
  const now = Date.now();
  const expiry = new Date(integration.token_expiry).getTime();

  if (expiry - now > 5 * 60 * 1000) {
    return {
      access_token: integration.access_token,
      refresh_token: integration.refresh_token,
    };
  }

  const oauth2Client = createOAuthClient();
  oauth2Client.setCredentials({ refresh_token: integration.refresh_token });

  const { credentials } = await oauth2Client.refreshAccessToken();

  const client = authenticatedSupabase ?? supabase;
  await client
    .from('google_sheets_integrations')
    .update({
      access_token: credentials.access_token!,
      token_expiry: new Date(credentials.expiry_date!).toISOString(),
    })
    .eq('id', integration.id);

  return {
    access_token: credentials.access_token!,
    refresh_token: integration.refresh_token,
  };
}

export async function getGoogleSheetsIntegration(
  ai_id: string,
  userId?: string,
  authenticatedSupabase?: SupabaseClient
): Promise<GoogleSheetsIntegration | null> {
  const client = authenticatedSupabase ?? supabase;
  let query = client
    .from('google_sheets_integrations')
    .select('*')
    .eq('ai_id', ai_id)
    .eq('sync_enabled', true);

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query.maybeSingle();

  if (error || !data) {
    return null;
  }

  const headerConfig = Array.isArray(data.header_config)
    ? (data.header_config as string[])
    : null;

  return {
    ...(data as GoogleSheetsIntegration),
    header_config: headerConfig,
  };
}

export async function getAuthorizedClients(
  integration: GoogleSheetsIntegration,
  authenticatedSupabase?: SupabaseClient
): Promise<AuthorizedClients> {
  const tokens = await refreshTokenIfNeeded(integration, authenticatedSupabase);

  const oauth2 = createOAuthClient();
  oauth2.setCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
  });

  const sheets = google.sheets({ version: 'v4', auth: oauth2 });
  const drive = google.drive({ version: 'v3', auth: oauth2 });

  return {
    sheets,
    drive,
    oauth2,
  };
}

export async function listAvailableSpreadsheets(
  integration: GoogleSheetsIntegration,
  authenticatedSupabase?: SupabaseClient
) {
  const { drive } = await getAuthorizedClients(integration, authenticatedSupabase);

  const response = await drive.files.list({
    q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed = false",
    fields: 'files(id, name, owners(displayName), createdTime, modifiedTime)',
    pageSize: 100,
    orderBy: 'modifiedTime desc',
  });

  return response.data.files ?? [];
}

export async function listWorksheets(
  integration: GoogleSheetsIntegration,
  spreadsheetId: string,
  authenticatedSupabase?: SupabaseClient
) {
  const { sheets } = await getAuthorizedClients(integration, authenticatedSupabase);

  const response = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets(properties(sheetId,title,index))',
  });

  return (
    response.data.sheets?.map((sheet) => ({
      id: sheet.properties?.sheetId?.toString() ?? '',
      title: sheet.properties?.title ?? 'Sheet',
      index: sheet.properties?.index ?? 0,
    })) ?? []
  );
}

export async function persistSheetSelection(
  integration: GoogleSheetsIntegration,
  selection: {
    spreadsheet_id: string | null;
    spreadsheet_name: string | null;
    worksheet_id: string | null;
    worksheet_name: string | null;
  },
  authenticatedSupabase?: SupabaseClient
) {
  const client = authenticatedSupabase ?? supabase;

  const { data, error } = await client
    .from('google_sheets_integrations')
    .update({
      spreadsheet_id: selection.spreadsheet_id,
      spreadsheet_name: selection.spreadsheet_name,
      worksheet_id: selection.worksheet_id,
      worksheet_name: selection.worksheet_name,
    })
    .eq('id', integration.id)
    .select()
    .maybeSingle();

  if (error || !data) {
    throw error || new Error('Failed to update Google Sheets selection');
  }

  return {
    ...(data as GoogleSheetsIntegration),
    header_config: Array.isArray(data.header_config) ? (data.header_config as string[]) : null,
  };
}

async function ensureSpreadsheet(
  integration: GoogleSheetsIntegration,
  authenticatedSupabase?: SupabaseClient
): Promise<GoogleSheetsIntegration> {
  if (integration.spreadsheet_id) {
    return integration;
  }

  const { sheets } = await getAuthorizedClients(integration, authenticatedSupabase);

  const response = await sheets.spreadsheets.create({
    requestBody: {
      properties: { title: DEFAULT_SPREADSHEET_TITLE },
      sheets: [
        {
          properties: {
            title: DEFAULT_WORKSHEET_TITLE,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    },
  });

  const spreadsheetId = response.data.spreadsheetId!;
  const spreadsheetName = response.data.properties?.title ?? DEFAULT_SPREADSHEET_TITLE;
  const worksheet = response.data.sheets?.[0]?.properties;

  const worksheetId = worksheet?.sheetId?.toString() ?? null;
  const worksheetName = worksheet?.title ?? DEFAULT_WORKSHEET_TITLE;

  const client = authenticatedSupabase ?? supabase;
  const { data, error } = await client
    .from('google_sheets_integrations')
    .update({
      spreadsheet_id: spreadsheetId,
      spreadsheet_name: spreadsheetName,
      worksheet_id: worksheetId,
      worksheet_name: worksheetName,
    })
    .eq('id', integration.id)
    .select()
    .maybeSingle();

  if (error || !data) {
    throw error || new Error('Failed to persist spreadsheet metadata');
  }

  return {
    ...(data as GoogleSheetsIntegration),
    header_config: Array.isArray(data.header_config) ? (data.header_config as string[]) : null,
  };
}

export async function ensureWorksheetAndHeaders(
  integration: GoogleSheetsIntegration,
  headers: string[],
  authenticatedSupabase?: SupabaseClient
) {
  const desiredHeaders = headers && headers.length > 0 ? headers : DEFAULT_HEADER_COLUMNS;
  let updatedIntegration = await ensureSpreadsheet(integration, authenticatedSupabase);
  const { sheets } = await getAuthorizedClients(updatedIntegration, authenticatedSupabase);

  const hasExactHeaders =
    Array.isArray(updatedIntegration.header_config) &&
    headersMatch(desiredHeaders, updatedIntegration.header_config as string[]);

  const spreadsheetId = updatedIntegration.spreadsheet_id;
  if (!spreadsheetId) {
    throw new Error('Missing spreadsheet_id for Google Sheets integration');
  }

  const spreadsheetResponse = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets(properties(sheetId,title,index))',
  });

  const availableSheets =
    spreadsheetResponse.data.sheets?.map((sheet) => ({
      id: sheet.properties?.sheetId?.toString() ?? '',
      title: sheet.properties?.title ?? 'Sheet',
      index: sheet.properties?.index ?? 0,
    })) ?? [];

  const client = authenticatedSupabase ?? supabase;

  const findSheetById = (id: string | null) =>
    id ? availableSheets.find((sheet) => sheet.id === id) ?? null : null;

  const findSheetByTitle = (title: string | null) =>
    title ? availableSheets.find((sheet) => sheet.title === title) ?? null : null;

  let targetSheet = findSheetById(updatedIntegration.worksheet_id) || findSheetByTitle(updatedIntegration.worksheet_name);

  if (!targetSheet) {
    const worksheetTitle = updatedIntegration.worksheet_name || DEFAULT_WORKSHEET_TITLE;
    const addSheetResponse = await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            addSheet: {
              properties: {
                title: worksheetTitle,
                gridProperties: {
                  frozenRowCount: 1,
                },
              },
            },
          },
        ],
      },
    });

    const newSheet = addSheetResponse.data.replies?.[0]?.addSheet?.properties;
    targetSheet = {
      id: newSheet?.sheetId?.toString() ?? '',
      title: newSheet?.title ?? worksheetTitle,
      index: newSheet?.index ?? 0,
    };
  }

  const updates: Partial<GoogleSheetsIntegration> = {};
  if (targetSheet.id && targetSheet.id !== updatedIntegration.worksheet_id) {
    updates.worksheet_id = targetSheet.id;
  }
  if (targetSheet.title && targetSheet.title !== updatedIntegration.worksheet_name) {
    updates.worksheet_name = targetSheet.title;
  }

  if (Object.keys(updates).length > 0) {
    const { data: updatedData, error: updateError } = await client
      .from('google_sheets_integrations')
      .update(updates)
      .eq('id', updatedIntegration.id)
      .select()
      .maybeSingle();

    if (updateError || !updatedData) {
      throw updateError || new Error('Failed to update worksheet metadata');
    }

    updatedIntegration = {
      ...(updatedData as GoogleSheetsIntegration),
      header_config: Array.isArray(updatedData.header_config)
        ? (updatedData.header_config as string[])
        : updatedIntegration.header_config,
    };
  } else {
    updatedIntegration.worksheet_id = targetSheet.id;
    updatedIntegration.worksheet_name = targetSheet.title;
  }

  const worksheetNameForRange = updatedIntegration.worksheet_name || targetSheet.title || DEFAULT_WORKSHEET_TITLE;
  const headersRange = `${worksheetNameForRange}!1:1`;

  const currentHeadersResponse = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: headersRange,
  });

  const currentHeaders = currentHeadersResponse.data.values?.[0] ?? [];

  const normalizedCurrent = currentHeaders.map((header: unknown) => String(header).trim());
  const normalizedDesired = desiredHeaders.map((header: string) => header.trim());

  const needsHeaderUpdate = !headersMatch(normalizedDesired, normalizedCurrent);

  if (!needsHeaderUpdate && hasExactHeaders) {
    return {
      ...updatedIntegration,
      worksheet_id: targetSheet.id,
      worksheet_name: worksheetNameForRange,
      header_config: normalizedDesired,
    };
  }

  if (needsHeaderUpdate) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: headersRange,
      valueInputOption: 'RAW',
      requestBody: {
        values: [normalizedDesired],
      },
    });

    const { data: updatedData, error: headerUpdateError } = await client
      .from('google_sheets_integrations')
      .update({ header_config: normalizedDesired })
      .eq('id', updatedIntegration.id)
      .select()
      .maybeSingle();

    if (headerUpdateError || !updatedData) {
      throw headerUpdateError || new Error('Failed to update header configuration');
    }

    updatedIntegration = {
      ...(updatedData as GoogleSheetsIntegration),
      header_config: normalizedDesired,
    };
    return updatedIntegration;
  }

  if (!hasExactHeaders) {
    const { data: syncedHeaders, error: headerSyncError } = await client
      .from('google_sheets_integrations')
      .update({ header_config: normalizedDesired })
      .eq('id', updatedIntegration.id)
      .select()
      .maybeSingle();

    if (!headerSyncError && syncedHeaders) {
      updatedIntegration = {
        ...(syncedHeaders as GoogleSheetsIntegration),
        header_config: normalizedDesired,
      };
    } else {
      updatedIntegration.header_config = normalizedDesired;
    }
  }

  return {
    ...updatedIntegration,
    worksheet_id: targetSheet.id,
    worksheet_name: worksheetNameForRange,
    header_config: normalizedDesired,
  };
}

export async function appendRows(
  integration: GoogleSheetsIntegration,
  rows: (string | number | null)[][],
  authenticatedSupabase?: SupabaseClient
): Promise<string> {
  const desiredHeaders = integration.header_config && integration.header_config.length > 0
    ? integration.header_config
    : DEFAULT_HEADER_COLUMNS;

  const updatedIntegration = await ensureWorksheetAndHeaders(integration, desiredHeaders, authenticatedSupabase);
  const { sheets } = await getAuthorizedClients(updatedIntegration, authenticatedSupabase);

  const response = await sheets.spreadsheets.values.append({
    spreadsheetId: updatedIntegration.spreadsheet_id!,
    range: `${updatedIntegration.worksheet_name}!A:A`,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: {
      values: rows,
    },
  });

  return response.data.updates?.updatedRange ?? '';
}

export async function updateRow(
  integration: GoogleSheetsIntegration,
  rowNumber: number,
  values: (string | number | null)[],
  authenticatedSupabase?: SupabaseClient
) {
  const updatedIntegration = await ensureWorksheetAndHeaders(integration, integration.header_config || [], authenticatedSupabase);
  const { sheets } = await getAuthorizedClients(updatedIntegration, authenticatedSupabase);

  const headerLength = updatedIntegration.header_config?.length ?? values.length;
  const endColumnIndex = Math.max(headerLength, values.length);
  const range = `${updatedIntegration.worksheet_name}!A${rowNumber}:${columnFromIndex(endColumnIndex)}${rowNumber}`;

  await sheets.spreadsheets.values.update({
    spreadsheetId: updatedIntegration.spreadsheet_id!,
    range,
    valueInputOption: 'RAW',
    requestBody: {
      values: [values],
    },
  });
}

function columnFromIndex(index: number) {
  let dividend = index;
  let columnLabel = '';

  while (dividend > 0) {
    let modulo = (dividend - 1) % 26;
    columnLabel = String.fromCharCode(65 + modulo) + columnLabel;
    dividend = Math.floor((dividend - modulo) / 26);
  }

  return columnLabel || 'A';
}

function formatAttributeLabel(key: string): string {
  return key
    .split('_')
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
}

function stringifyValue(value: unknown): string {
  if (value === null || typeof value === 'undefined') {
    return '';
  }

  if (Array.isArray(value)) {
    return value.map((item) => stringifyValue(item)).join(', ');
  }

  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return String(value);
}

function extractRowNumberFromRange(range?: string | null): number | null {
  if (!range) return null;
  const match = range.match(/!.*?(\d+)/);
  if (!match) return null;
  const rowNumber = Number.parseInt(match[1], 10);
  return Number.isNaN(rowNumber) ? null : rowNumber;
}

function buildHeaderList(
  integration: GoogleSheetsIntegration,
  additionalHeaders: string[]
): string[] {
  const defaults = [...DEFAULT_HEADER_COLUMNS];
  const existing = integration.header_config && integration.header_config.length > 0
    ? integration.header_config
    : [];

  const orderedHeaders: string[] = [];
  const seen = new Set<string>();

  const pushHeader = (header: string) => {
    if (!header) return;
    if (seen.has(header)) return;
    orderedHeaders.push(header);
    seen.add(header);
  };

  defaults.forEach(pushHeader);
  existing.forEach(pushHeader);
  additionalHeaders.forEach(pushHeader);

  return orderedHeaders;
}

export async function syncLeadToGoogleSheets(
  leadId: string,
  aiId: string,
  userId: string,
  authenticatedSupabase: SupabaseClient
) {
  console.log('[syncLeadToGoogleSheets] Starting sync:', { leadId, aiId, userId });
  
  // First, check if the lead exists at all (bypass RLS check)
  const { data: authData } = await authenticatedSupabase.auth.getUser();
  console.log('[syncLeadToGoogleSheets] Authenticated user:', authData?.user?.id);
  
  const leadQuery = await authenticatedSupabase
    .from('end_users')
    .select('id, client_id, name, email, phone, ai_id, custom_attributes, created_at')
    .eq('id', leadId)
    .maybeSingle();

  console.log('[syncLeadToGoogleSheets] Lead query result:', { 
    error: leadQuery.error, 
    hasData: !!leadQuery.data,
    data: leadQuery.data,
    expectedClientId: authData?.user?.id,
    actualClientId: leadQuery.data?.client_id
  });

  if (leadQuery.error || !leadQuery.data) {
    console.error('[syncLeadToGoogleSheets] Lead not found - Error:', leadQuery.error);
    console.error('[syncLeadToGoogleSheets] This is likely due to RLS policy requiring client_id = auth.uid()');
    console.error('[syncLeadToGoogleSheets] Auth user ID:', authData?.user?.id);
    console.error('[syncLeadToGoogleSheets] Lead ID:', leadId);
    throw new Error('Lead not found');
  }

  const lead = leadQuery.data as {
    id: string;
    client_id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    ai_id: string | null;
    custom_attributes: Record<string, unknown> | null;
    created_at: string;
  };

  if (lead.client_id !== userId) {
    throw new Error('Unauthorized lead access');
  }

  const resolvedAiId = aiId || lead.ai_id;
  if (!resolvedAiId) {
    throw new Error('Missing AI identifier for lead');
  }

  const integration = await getGoogleSheetsIntegration(resolvedAiId, userId, authenticatedSupabase);
  if (!integration) {
    throw new Error('Google Sheets not connected for this AI');
  }

  const { data: aiInfo } = await authenticatedSupabase
    .from('business_info')
    .select('ai_name')
    .eq('id', resolvedAiId)
    .maybeSingle();

  const { data: tagMappings } = await authenticatedSupabase
    .from('lead_tag_map')
    .select('tag_id')
    .eq('lead_id', leadId);

  const tagIds = (tagMappings ?? []).map((mapping: { tag_id: string }) => mapping.tag_id);
  let tagsDisplay = '';

  if (tagIds.length > 0) {
    const { data: tagsData } = await authenticatedSupabase
      .from('lead_tags')
      .select('id, name')
      .in('id', tagIds);

    tagsDisplay = (tagsData ?? []).map((tag) => tag.name).filter(Boolean).join(', ');
  }

  const customAttributes = lead.custom_attributes ?? {};
  const additionalHeaders = Object.keys(customAttributes).map((key) => formatAttributeLabel(key));

  const headers = buildHeaderList(integration, additionalHeaders);

  const desiredIntegrationState = await ensureWorksheetAndHeaders(integration, headers, authenticatedSupabase);

  const valueMap = new Map<string, string | null>();
  valueMap.set('Lead Name', lead.name ?? '');
  valueMap.set('Email', lead.email ?? '');
  valueMap.set('Phone', lead.phone ?? '');
  valueMap.set('AI Name', aiInfo?.ai_name ?? '');
  valueMap.set('Source', ''); // Source not available in end_users table
  valueMap.set('Tags', tagsDisplay);
  valueMap.set('Created At', lead.created_at ? new Date(lead.created_at).toISOString() : '');
  valueMap.set('Last Updated', lead.created_at ? new Date(lead.created_at).toISOString() : ''); // Use created_at as fallback

  Object.entries(customAttributes).forEach(([key, value]) => {
    const header = formatAttributeLabel(key);
    valueMap.set(header, stringifyValue(value));
  });

  const rowValues = headers.map((header) => valueMap.get(header) ?? '');

  const { data: existingMapping } = await authenticatedSupabase
    .from('sheet_lead_mappings')
    .select('id, row_number')
    .eq('lead_id', leadId)
    .eq('sheets_integration_id', desiredIntegrationState.id)
    .maybeSingle();

  let rowNumber = existingMapping?.row_number ?? null;

  try {
    if (existingMapping && desiredIntegrationState.auto_update_leads && rowNumber) {
      await updateRow(desiredIntegrationState, rowNumber, rowValues, authenticatedSupabase);
    } else if (!existingMapping && desiredIntegrationState.auto_append_leads) {
      const updatedRange = await appendRows(desiredIntegrationState, [rowValues], authenticatedSupabase);
      rowNumber = extractRowNumberFromRange(updatedRange);
    } else {
      return { skipped: true, reason: 'Sync disabled for this lead' };
    }

    const now = new Date().toISOString();

    const { error: mappingUpsertError } = await authenticatedSupabase
      .from('sheet_lead_mappings')
      .upsert(
        {
          lead_id: leadId,
          sheets_integration_id: desiredIntegrationState.id,
          row_number: rowNumber,
          last_synced_at: now,
          sync_status: 'synced',
          sync_error: null,
        },
        { onConflict: 'lead_id' }
      );

    if (mappingUpsertError) {
      throw new Error(`Failed to update Google Sheets mapping: ${mappingUpsertError.message}`);
    }

    await authenticatedSupabase
      .from('google_sheets_integrations')
      .update({ last_sync_at: now, header_config: headers })
      .eq('id', desiredIntegrationState.id);

    return { success: true, rowNumber };
  } catch (error) {
    const now = new Date().toISOString();

    await authenticatedSupabase
      .from('sheet_lead_mappings')
      .upsert(
        {
          id: existingMapping?.id,
          lead_id: leadId,
          sheets_integration_id: desiredIntegrationState.id,
          row_number: rowNumber,
          last_synced_at: now,
          sync_status: 'error',
          sync_error: error instanceof Error ? error.message : 'Unknown error',
        },
        { onConflict: 'lead_id' }
      );

    throw error;
  }
}
