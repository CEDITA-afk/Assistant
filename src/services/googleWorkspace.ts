import type {
  AccountTransfer,
  AccountType,
  CalendarEvent,
  CardNetwork,
  CardType,
  DriveAttachment,
  ExpenseItem,
  FinancialAccount,
  MonthlyBudget,
  PaymentCard,
  ShoppingItem,
  TaskItem,
  WorkspaceData,
} from '../types/workspace';
import {
  decryptWorkspaceData,
  encryptWorkspaceData,
  type EncryptedVaultPayload,
} from '../utils/cryptoSync';

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskRecord {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
  updated?: string;
}

export interface DriveFileRecord {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  size?: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: string[];
}

async function googleFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    if (res.status === 401) {
      throw new Error('Google Workspace session expired. Please reconnect your Google account.');
    }
    throw new Error(`Google API error (${res.status}): ${text.slice(0, 180)}`);
  }

  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

async function googleFetchText(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<string> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    if (res.status === 401) {
      throw new Error('Google Workspace session expired. Please reconnect your Google account.');
    }
    throw new Error(`Google API error (${res.status}): ${text.slice(0, 180)}`);
  }
  return res.text();
}

// ---------------- GOOGLE CALENDAR ----------------

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  daysAhead = 21
): Promise<CalendarEvent[]> {
  const now = new Date();
  now.setDate(now.getDate() - 3);
  const max = new Date();
  max.setDate(max.getDate() + daysAhead);

  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin: now.toISOString(),
    timeMax: max.toISOString(),
    maxResults: '40',
  });

  const data = await googleFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    accessToken
  );

  return (data.items || []).map((ev) => {
    const startRaw = ev.start?.dateTime || ev.start?.date || new Date().toISOString();
    const endRaw = ev.end?.dateTime || ev.end?.date || startRaw;
    const isAllDay = !ev.start?.dateTime;
    const startDt = new Date(startRaw);
    const endDt = new Date(endRaw);
    const date = startRaw.slice(0, 10);
    const startTime = isAllDay
      ? '09:00'
      : `${String(startDt.getHours()).padStart(2, '0')}:${String(startDt.getMinutes()).padStart(2, '0')}`;
    const endTime = isAllDay
      ? '10:00'
      : `${String(endDt.getHours()).padStart(2, '0')}:${String(endDt.getMinutes()).padStart(2, '0')}`;

    return {
      id: `gcal-${ev.id}`,
      googleEventId: ev.id,
      title: ev.summary || '(Untitled Event)',
      date,
      startTime,
      endTime,
      location: ev.location,
      description: ev.description,
      category: 'work',
      reminderMinutes: 15,
    };
  });
}

export async function createGoogleCalendarEvent(
  accessToken: string,
  event: CalendarEvent
): Promise<string> {
  const tzOffset = -new Date().getTimezoneOffset();
  const sign = tzOffset >= 0 ? '+' : '-';
  const absH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0');
  const absM = String(Math.abs(tzOffset) % 60).padStart(2, '0');
  const offsetStr = `${sign}${absH}:${absM}`;

  const body = {
    summary: event.title,
    location: event.location || undefined,
    description: event.description || undefined,
    start: { dateTime: `${event.date}T${event.startTime}:00${offsetStr}` },
    end: { dateTime: `${event.date}T${event.endTime}:00${offsetStr}` },
  };

  const created = await googleFetch<{ id: string }>(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
  return created.id;
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  googleEventId: string
): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(googleEventId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

// ---------------- GOOGLE TASKS ----------------

export async function fetchGoogleTaskLists(
  accessToken: string
): Promise<GoogleTaskList[]> {
  const data = await googleFetch<{ items?: GoogleTaskList[] }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken
  );
  return data.items || [];
}

export async function fetchGoogleTasks(
  accessToken: string,
  taskListId = '@default'
): Promise<GoogleTaskRecord[]> {
  const data = await googleFetch<{ items?: GoogleTaskRecord[] }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&maxResults=50`,
    accessToken
  );
  return data.items || [];
}

export async function createGoogleTask(
  accessToken: string,
  task: TaskItem,
  taskListId = '@default'
): Promise<string> {
  const res = await googleFetch<{ id: string }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: task.title,
        notes: task.notes || `Eisenhower ${task.quadrant} · Priority: ${task.priority}`,
        due: `${task.dueDate}T12:00:00.000Z`,
        status: task.kanbanStatus === 'done' ? 'completed' : 'needsAction',
      }),
    }
  );
  return res.id;
}

export async function updateGoogleTaskStatus(
  accessToken: string,
  googleTaskId: string,
  completed: boolean,
  taskListId = '@default'
): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(googleTaskId)}`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
      }),
    }
  );
}

export async function deleteGoogleTask(
  accessToken: string,
  googleTaskId: string,
  taskListId = '@default'
): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(googleTaskId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

// ---------------- GOOGLE DRIVE DOCUMENTS (READ & WRITE) ----------------

export async function listDriveFiles(
  accessToken: string,
  query?: string
): Promise<DriveFileRecord[]> {
  const qParts = ['trashed = false'];
  if (query && query.trim()) {
    const safe = query.trim().replace(/'/g, "\\'");
    qParts.push(`name contains '${safe}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(' and '),
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime,size)',
  });

  const data = await googleFetch<{ files?: DriveFileRecord[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files || [];
}

export async function createCollaborativeDriveDoc(
  accessToken: string,
  title: string,
  content: string
): Promise<DriveFileRecord> {
  const metadata = {
    name: title,
    mimeType: 'application/vnd.google-apps.document',
  };
  const boundary = 'cadence_multipart_boundary';
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    '',
    content,
    `--${boundary}--`,
  ].join('\r\n');

  return googleFetch<DriveFileRecord>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime',
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
}

export async function readDriveDocumentContent(
  accessToken: string,
  file: Pick<DriveFileRecord, 'id' | 'mimeType'>
): Promise<string> {
  if (file.mimeType === 'application/vnd.google-apps.document') {
    return googleFetchText(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`,
      accessToken
    );
  }
  if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    return googleFetchText(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`,
      accessToken
    );
  }
  if (file.mimeType === 'application/vnd.google-apps.presentation') {
    return googleFetchText(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`,
      accessToken
    );
  }
  return googleFetchText(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    accessToken
  );
}

export async function updateDriveDocumentContent(
  accessToken: string,
  fileId: string,
  content: string,
  mimeType = 'text/plain'
): Promise<DriveFileRecord> {
  return googleFetch<DriveFileRecord>(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,mimeType,webViewLink,modifiedTime`,
    accessToken,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': `${mimeType}; charset=UTF-8`,
      },
      body: content,
    }
  );
}

export function matchDriveFilesToTask(
  taskTitle: string,
  taskNotes: string | undefined,
  driveFiles: DriveFileRecord[]
): DriveAttachment[] {
  const keywords = `${taskTitle} ${taskNotes || ''}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  if (keywords.length === 0) return [];

  return driveFiles
    .filter((file) => {
      const nameLower = file.name.toLowerCase();
      return keywords.some((kw) => nameLower.includes(kw));
    })
    .slice(0, 3)
    .map((file) => ({
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      webViewLink: file.webViewLink,
      modifiedTime: file.modifiedTime,
      autoMatched: true,
      source: 'drive' as const,
    }));
}

// ---------------- ENCRYPTED DRIVE APPDATA SYNC ----------------

const VAULT_FILENAME = 'cadence-encrypted-vault.json';

async function findVaultFileId(accessToken: string): Promise<string | null> {
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    q: `name = '${VAULT_FILENAME}'`,
    fields: 'files(id,name,modifiedTime)',
  });
  const data = await googleFetch<{ files?: Array<{ id: string; modifiedTime?: string }> }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files?.[0]?.id || null;
}

export async function uploadEncryptedVaultToDrive(
  accessToken: string,
  workspace: WorkspaceData,
  passphrase: string
): Promise<{ fileId: string; updatedAt: string }> {
  const payload = await encryptWorkspaceData(workspace, passphrase);
  const existingId = await findVaultFileId(accessToken);

  const boundary = 'cadence_vault_boundary';
  const metadata = existingId
    ? { name: VAULT_FILENAME }
    : { name: VAULT_FILENAME, parents: ['appDataFolder'] };

  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(payload),
    `--${boundary}--`,
  ].join('\r\n');

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id,modifiedTime`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime';

  const result = await googleFetch<{ id: string }>(url, accessToken, {
    method: existingId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });

  return { fileId: result.id, updatedAt: payload.updatedAt };
}

export async function downloadEncryptedVaultFromDrive(
  accessToken: string,
  passphrase: string
): Promise<WorkspaceData> {
  const existingId = await findVaultFileId(accessToken);
  if (!existingId) {
    throw new Error('No encrypted Cadence vault found in Google Drive appDataFolder yet.');
  }

  const payload = await googleFetch<EncryptedVaultPayload>(
    `https://www.googleapis.com/drive/v3/files/${existingId}?alt=media`,
    accessToken
  );
  return decryptWorkspaceData(payload, passphrase);
}

// ---------------- GOOGLE SHEETS (READ & WRITE) ----------------

export async function listGoogleSpreadsheets(
  accessToken: string
): Promise<DriveFileRecord[]> {
  const params = new URLSearchParams({
    q: "mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false",
    pageSize: '20',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime)',
  });
  const data = await googleFetch<{ files?: DriveFileRecord[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files || [];
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const meta = await googleFetch<{
    spreadsheetId: string;
    properties: { title: string };
    sheets: Array<{ properties: { title: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,properties.title,sheets.properties.title`,
    accessToken
  );
  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.properties.title,
    sheets: meta.sheets.map((s) => s.properties.title),
  };
}

export async function readSheetRange(
  accessToken: string,
  spreadsheetId: string,
  range: string
): Promise<string[][]> {
  const data = await googleFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}`,
    accessToken
  );
  return data.values || [];
}

export async function writeSheetRange(
  accessToken: string,
  spreadsheetId: string,
  range: string,
  values: Array<Array<string | number>>
): Promise<void> {
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ range, majorDimension: 'ROWS', values }),
    }
  );
}

export async function appendSheetRow(
  accessToken: string,
  spreadsheetId: string,
  sheetTab: string,
  row: Array<string | number>
): Promise<void> {
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${sheetTab}!A1`)}:append?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [row] }),
    }
  );
}

export async function createFinanceSpreadsheet(
  accessToken: string
): Promise<{ spreadsheetId: string; title: string; url: string }> {
  const res = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: { title: 'Cadence Finanze, Conti & Spesa' },
      sheets: [
        { properties: { title: 'Accounts' } },
        { properties: { title: 'Cards' } },
        { properties: { title: 'Expenses' } },
        { properties: { title: 'Transfers' } },
        { properties: { title: 'Budget' } },
        { properties: { title: 'Shopping' } },
      ],
    }),
  });

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${res.spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: 'Accounts!A1:G1',
            values: [['ID', 'Nome Conto', 'Tipo', 'Istituto', 'IBAN Ultime 4', 'Saldo', 'Note']],
          },
          {
            range: 'Cards!A1:H1',
            values: [['ID', 'Nome Carta', 'Tipo', 'Circuito', 'Ultime 4', 'Conto Collegato', 'Plafond Mensile', 'Attiva']],
          },
          {
            range: 'Expenses!A1:G1',
            values: [['Data', 'Descrizione', 'Categoria', 'Importo', 'Conto', 'Carta', 'Note']],
          },
          {
            range: 'Transfers!A1:E1',
            values: [['Data', 'Da Conto', 'A Conto', 'Importo', 'Note']],
          },
          {
            range: 'Budget!A1:C1',
            values: [['Categoria', 'Limite Mensile', 'Mese']],
          },
          {
            range: 'Shopping!A1:E1',
            values: [['Articolo', 'Categoria', 'Quantità', 'Prezzo Stimato', 'Preso']],
          },
        ],
      }),
    }
  );

  return {
    spreadsheetId: res.spreadsheetId,
    title: res.properties.title,
    url: res.spreadsheetUrl,
  };
}

async function ensureSpreadsheetTabs(
  accessToken: string,
  spreadsheetId: string,
  existingTabs: string[],
  requiredTabs: string[]
): Promise<string[]> {
  const existingLower = new Set(existingTabs.map((t) => t.toLowerCase()));
  const missing = requiredTabs.filter((t) => !existingLower.has(t.toLowerCase()));
  if (missing.length === 0) return existingTabs;

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    }
  );
  return [...existingTabs, ...missing];
}

export async function syncFinanceDataToGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  expenses: ExpenseItem[],
  budget: MonthlyBudget,
  shoppingList: ShoppingItem[],
  accounts: FinancialAccount[] = [],
  cards: PaymentCard[] = [],
  transfers: AccountTransfer[] = []
): Promise<string[]> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const tabTitles = await ensureSpreadsheetTabs(accessToken, spreadsheetId, meta.sheets, [
    'Accounts',
    'Cards',
    'Expenses',
    'Transfers',
    'Budget',
    'Shopping',
  ]);

  const findTab = (needle: string, fallback: string) =>
    tabTitles.find((t) => t.toLowerCase().includes(needle)) || fallback;

  const accountsTab = findTab('account', 'Accounts');
  const cardsTab = findTab('card', 'Cards');
  const expTab = findTab('expense', 'Expenses');
  const transfersTab = findTab('transfer', 'Transfers');
  const budgetTab = findTab('budget', 'Budget');
  const shopTab = findTab('shop', 'Shopping');

  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));
  const cardLabelById = new Map(
    cards.map((c) => [c.id, `${c.name}${c.last4 ? ` ••${c.last4}` : ''}`])
  );

  const accountRows: Array<Array<string | number>> = [
    ['ID', 'Nome Conto', 'Tipo', 'Istituto', 'IBAN Ultime 4', 'Saldo', 'Note'],
    ...accounts.map((a) => [
      a.id,
      a.name,
      a.type,
      a.institution || '',
      a.ibanLast4 || '',
      Number(a.balance.toFixed(2)),
      a.notes || '',
    ]),
  ];

  const cardRows: Array<Array<string | number>> = [
    ['ID', 'Nome Carta', 'Tipo', 'Circuito', 'Ultime 4', 'Conto Collegato', 'Plafond Mensile', 'Attiva'],
    ...cards.map((c) => [
      c.id,
      c.name,
      c.cardType,
      c.network,
      c.last4 || '',
      accountNameById.get(c.linkedAccountId) || c.linkedAccountId || '',
      c.monthlyLimit ?? '',
      c.active ? 'Si' : 'No',
    ]),
  ];

  const expenseRows: Array<Array<string | number>> = [
    ['Data', 'Descrizione', 'Categoria', 'Importo', 'Conto', 'Carta', 'Note'],
    ...expenses.map((e) => [
      e.date,
      e.description,
      e.category,
      Number(e.amount.toFixed(2)),
      e.accountId ? accountNameById.get(e.accountId) || e.accountId : '',
      e.cardId ? cardLabelById.get(e.cardId) || e.cardId : '',
      e.notes || '',
    ]),
  ];

  const transferRows: Array<Array<string | number>> = [
    ['Data', 'Da Conto', 'A Conto', 'Importo', 'Note'],
    ...transfers.map((tr) => [
      tr.date,
      accountNameById.get(tr.fromAccountId) || tr.fromAccountId,
      accountNameById.get(tr.toAccountId) || tr.toAccountId,
      Number(tr.amount.toFixed(2)),
      tr.notes || '',
    ]),
  ];

  const budgetRows: Array<Array<string | number>> = [
    ['Categoria', 'Limite Mensile', 'Mese'],
    ...Object.entries(budget.categoryLimits).map(([cat, limit]) => [cat, limit, budget.month]),
    ['LIMITE TOTALE', budget.totalLimit, budget.month],
  ];

  const shoppingRows: Array<Array<string | number>> = [
    ['Articolo', 'Categoria', 'Quantità', 'Prezzo Stimato', 'Preso'],
    ...shoppingList.map((s) => [
      s.name,
      s.category,
      s.quantity,
      Number(s.estimatedPrice.toFixed(2)),
      s.checked ? 'Si' : 'No',
    ]),
  ];

  const targetTabs = Array.from(
    new Set([accountsTab, cardsTab, expTab, transfersTab, budgetTab, shopTab])
  );

  // Pulisce eventuali righe vecchie prima della scrittura
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ranges: targetTabs.map((t) => `${t}!A1:H500`),
      }),
    }
  );

  const updates: Array<{ range: string; values: Array<Array<string | number>> }> = [
    { range: `${accountsTab}!A1`, values: accountRows },
    { range: `${cardsTab}!A1`, values: cardRows },
    { range: `${expTab}!A1`, values: expenseRows },
    { range: `${transfersTab}!A1`, values: transferRows },
    { range: `${budgetTab}!A1`, values: budgetRows },
    { range: `${shopTab}!A1`, values: shoppingRows },
  ];

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: updates,
      }),
    }
  );

  return tabTitles;
}

const VALID_ACCOUNT_TYPES: AccountType[] = ['bank', 'cash', 'savings', 'prepaid'];
const VALID_CARD_TYPES: CardType[] = ['debit', 'credit', 'prepaid', 'virtual'];
const VALID_NETWORKS: CardNetwork[] = ['Visa', 'Mastercard', 'Bancomat', 'Amex', 'Altro'];

export async function importAccountsAndCardsFromGoogleSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{ accounts: FinancialAccount[]; cards: PaymentCard[] }> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const accountsTab = meta.sheets.find((t) => t.toLowerCase().includes('account'));
  const cardsTab = meta.sheets.find((t) => t.toLowerCase().includes('card'));

  if (!accountsTab && !cardsTab) {
    throw new Error(
      'Nessuna scheda "Accounts" o "Cards" trovata nel foglio selezionato. Esegui prima una sincronizzazione.'
    );
  }

  const accounts: FinancialAccount[] = [];
  const palette: FinancialAccount['color'][] = ['blue', 'emerald', 'amber', 'slate'];

  if (accountsTab) {
    const rows = await readSheetRange(accessToken, spreadsheetId, `${accountsTab}!A2:G200`);
    rows.forEach((row, idx) => {
      const name = (row[1] || '').trim();
      if (!name) return;
      const rawType = (row[2] || 'bank').trim().toLowerCase() as AccountType;
      const type: AccountType = VALID_ACCOUNT_TYPES.includes(rawType) ? rawType : 'bank';
      const parsedBalance = parseFloat(String(row[5] || '0').replace(',', '.'));
      accounts.push({
        id: (row[0] || `acc-imp-${idx + 1}`).trim(),
        name,
        type,
        institution: (row[3] || '').trim() || undefined,
        ibanLast4: (row[4] || '').trim() || undefined,
        balance: Number.isFinite(parsedBalance) ? parsedBalance : 0,
        color: type === 'cash' ? 'emerald' : palette[idx % palette.length],
        notes: (row[6] || '').trim() || undefined,
      });
    });
  }

  const accountIdByName = new Map(accounts.map((a) => [a.name.toLowerCase(), a.id]));
  const accountIdSet = new Set(accounts.map((a) => a.id));

  const cards: PaymentCard[] = [];
  if (cardsTab) {
    const rows = await readSheetRange(accessToken, spreadsheetId, `${cardsTab}!A2:H200`);
    rows.forEach((row, idx) => {
      const name = (row[1] || '').trim();
      if (!name) return;
      const rawType = (row[2] || 'debit').trim().toLowerCase() as CardType;
      const cardType: CardType = VALID_CARD_TYPES.includes(rawType) ? rawType : 'debit';
      const rawNet = (row[3] || 'Visa').trim() as CardNetwork;
      const network: CardNetwork = VALID_NETWORKS.includes(rawNet) ? rawNet : 'Altro';
      const rawLinked = (row[5] || '').trim();
      const linkedAccountId = accountIdSet.has(rawLinked)
        ? rawLinked
        : accountIdByName.get(rawLinked.toLowerCase()) || accounts[0]?.id || '';
      const parsedLimit = parseFloat(String(row[6] || '').replace(',', '.'));
      const activeStr = String(row[7] || 'Si').trim().toLowerCase();
      cards.push({
        id: (row[0] || `crd-imp-${idx + 1}`).trim(),
        name,
        cardType,
        network,
        last4: (row[4] || '').trim().slice(-4),
        linkedAccountId,
        monthlyLimit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : undefined,
        active: activeStr !== 'no' && activeStr !== 'false' && activeStr !== '0',
      });
    });
  }

  return { accounts, cards };
}
