import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");

import { google } from "googleapis";

export const SHEET_ID =
  process.env.GOOGLE_SHEET_ID || "1tudEoLsqnHvTlV9jxjSeFWf7SWgeAqZ3lqihmp5NLqk";

let cachedSheets: ReturnType<typeof google.sheets> | null = null;

export function getSheetsClient() {
  if (cachedSheets) return cachedSheets;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !rawKey) {
    throw new Error("Missing Google Service Account credentials");
  }
  const private_key = rawKey.replace(/\\n/g, "\n").replace(/"/g, "").trim();
  const auth = new google.auth.GoogleAuth({
    credentials: { client_email: email, private_key },
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  cachedSheets = google.sheets({ version: "v4", auth });
  return cachedSheets;
}

export type DashboardUser = {
  name: string;
  passcode: string;
};

export type IssueRow = {
  _rowIdx: number;
  "#": string;
  "Store RKD Number": string;
  "Timestamp": string;
  "Person Filling Name": string;
  "Item Name": string;
  "Require Qty": string;
  "Units": string;
  "Issue Qty": string;
  "Status": string;
  "Department": string;
  "Machine Name": string;
  "Machine ID": string;
  "Vendor Name"?: string;
  "Price"?: string;
  "Total Price"?: string;
};

const BASE_HEADERS = [
  "#",
  "Store RKD Number",
  "Timestamp",
  "Person Filling Name",
  "Item Name",
  "Require Qty",
  "Units",
  "Issue Qty",
  "Status",
  "Department",
  "Machine Name",
  "Machine ID",
] as const;

const CACHE_TTL_MS = 60_000;

let cachedUsers: DashboardUser[] | null = null;
let lastUsersFetch = 0;

let cachedRawRows: string[][] | null = null;
let lastRowsFetch = 0;
let rowsInFlight: Promise<string[][]> | null = null;

export async function getDashboardUsers(forceRefresh = false): Promise<DashboardUser[]> {
  const now = Date.now();
  if (!forceRefresh && cachedUsers && now - lastUsersFetch < CACHE_TTL_MS) {
    return cachedUsers;
  }

  const sheets = getSheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: "Dashboard-User!A:B",
  });

  const rows = res.data.values || [];
  const users: DashboardUser[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const name = String(rows[i]?.[0] ?? "").trim();
    const passcode = String(rows[i]?.[1] ?? "").trim();
    if (!name || !passcode) continue;
    // Skip header row
    if (i === 0 && (name.toLowerCase() === "department" || name.toLowerCase() === "name" || passcode.toLowerCase() === "passcode")) {
      continue;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    users.push({ name, passcode });
  }

  cachedUsers = users;
  lastUsersFetch = now;
  return users;
}

async function getRawStoreRows(forceRefresh = false): Promise<string[][]> {
  const now = Date.now();
  if (!forceRefresh && cachedRawRows && now - lastRowsFetch < CACHE_TTL_MS) {
    return cachedRawRows;
  }

  if (!forceRefresh && rowsInFlight) {
    return rowsInFlight;
  }

  rowsInFlight = (async () => {
    try {
      const sheets = getSheetsClient();
      const res = await sheets.spreadsheets.values.get({
        spreadsheetId: SHEET_ID,
        range: "StoreDataEntry!A:O",
      });
      const rows = (res.data.values || []) as string[][];
      cachedRawRows = rows;
      lastRowsFetch = Date.now();
      return rows;
    } finally {
      rowsInFlight = null;
    }
  })();

  return rowsInFlight;
}

export function warmStoreCache() {
  getRawStoreRows(false).catch(() => {
    // Best-effort background warm-up
  });
}

export async function getPersonIssues(
  personName: string,
  year: number,
  forceRefresh = false
): Promise<IssueRow[]> {
  const allRows = await getRawStoreRows(forceRefresh);
  const targetPerson = personName.trim().toLowerCase();
  const isAdmin = targetPerson === "admin";
  const result: IssueRow[] = [];

  for (let idx = 0; idx < allRows.length; idx++) {
    const row = allRows[idx];
    const rkd = String(row[1] ?? "").trim();
    if (!rkd.startsWith("RKD")) continue;

    const status = String(row[8] ?? "").trim();
    if (status !== "Requirement Closed") continue;

    const issueQty = parseFloat(String(row[7] ?? "0")) || 0;
    if (issueQty <= 0) continue;

    if (!isAdmin) {
      const person = String(row[3] ?? "").trim();
      if (person.toLowerCase() !== targetPerson) continue;
    }

    const ts = String(row[2] ?? "");
    const yearMatch = ts.match(/\b(20\d{2})\b/);
    const rowYear = yearMatch ? parseInt(yearMatch[1], 10) : 0;
    if (rowYear !== year) continue;

    const obj: any = { _rowIdx: idx + 1 };
    BASE_HEADERS.forEach((h, i) => {
      obj[h] = row[i] !== undefined ? String(row[i]) : "";
    });
    if (isAdmin) {
      const vendor = row[13] !== undefined ? String(row[13]) : "";
      const priceStr = row[14] !== undefined ? String(row[14]) : "";
      const price = parseFloat(priceStr || "0") || 0;
      obj["Vendor Name"] = vendor;
      obj["Price"] = priceStr;
      obj["Total Price"] = (issueQty * price).toFixed(2);
    }
    result.push(obj as IssueRow);
  }

  return result;
}
