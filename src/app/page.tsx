"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import styles from "./dashboard.module.css";
import ModernDatePicker from "@/components/ModernDatePicker";
import {
  RefreshCw,
  Search,
  FileText,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Maximize,
  LogOut,
  Lock,
  User,
  ChevronDown,
  X,
  Eye,
  EyeOff,
  Check,
  ShieldAlert,
} from "lucide-react";

type IssueRow = {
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

const RKD_LOGO_URL =
  "https://static.wixstatic.com/media/68b92a_d71e34133826499983234774dea1945b~mv2.png/v1/fill/w_186,h_156,al_c,q_85,usm_0.66_1.00_0.01,enc_avif,quality_auto/RKD-Logo.png";

// ── Month lookup ───────────────────────────────────────────────────────────
const MONTH_MAP: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  "\u091C\u0928\u0935\u0930\u0940": 0,
  "\u092B\u0930\u0935\u0930\u0940": 1,
  "\u092E\u093E\u0930\u094D\u091A": 2,
  "\u0905\u092A\u094D\u0930\u0948\u0932": 3,
  "\u092E\u0908": 4,
  "\u092E\u092F\u0940": 4,
  "\u091C\u0942\u0928": 5,
  "\u091C\u0941\u0932\u093E\u0908": 6,
  "\u0905\u0917\u0938\u094D\u0924": 7,
  "\u0938\u093F\u0924\u0902\u092C\u0930": 8,
  "\u0938\u093F\u0924\u092E\u094D\u092C\u0930": 8,
  "\u0905\u0915\u094D\u091F\u0942\u092C\u0930": 9,
  "\u0905\u0915\u094D\u0924\u0942\u092C\u0930": 9,
  "\u0928\u0935\u0902\u092C\u0930": 10,
  "\u0928\u0935\u092E\u094D\u092C\u0930": 10,
  "\u0926\u093F\u0938\u0902\u092C\u0930": 11,
  "\u0926\u093F\u0938\u092E\u094D\u092C\u0930": 11,
};

function toNum(v: unknown) {
  const n = parseFloat(String(v ?? "").replace(/,/g, ""));
  return isNaN(n) ? 0 : n;
}

function extractTimeParts(ts: string): [number, number, number] {
  const m = ts.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?/);
  if (!m) return [0, 0, 0];
  let hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  const ss = m[3] ? parseInt(m[3], 10) : 0;
  const ampm = m[4]?.toLowerCase();
  if (ampm === "pm" && hh < 12) hh += 12;
  if (ampm === "am" && hh === 12) hh = 0;
  return [hh, mm, ss];
}

function parseDate(ts: string): Date {
  if (!ts) return new Date(0);
  const [hh, mm, ss] = extractTimeParts(ts);

  const numMatch = ts.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (numMatch) {
    const a = parseInt(numMatch[1], 10);
    const b = parseInt(numMatch[2], 10);
    const y = parseInt(numMatch[3], 10);
    if (y >= 2000 && b >= 1 && b <= 12 && a >= 1 && a <= 31) return new Date(y, b - 1, a, hh, mm, ss);
    if (y >= 2000 && a >= 1 && a <= 12 && b >= 1 && b <= 31) return new Date(y, a - 1, b, hh, mm, ss);
  }

  const isoNum = ts.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (isoNum) {
    const y = parseInt(isoNum[1], 10);
    const m = parseInt(isoNum[2], 10);
    const d = parseInt(isoNum[3], 10);
    if (y >= 2000 && m >= 1 && m <= 12 && d >= 1 && d <= 31) return new Date(y, m - 1, d, hh, mm, ss);
  }

  const dashMatch = ts.match(/(\d{1,2})-([^\d\-\/]+)-(\d{4})/u);
  if (dashMatch) {
    const d = parseInt(dashMatch[1], 10);
    const rawMonth = dashMatch[2].trim();
    const y = parseInt(dashMatch[3], 10);
    const m = MONTH_MAP[rawMonth] ?? MONTH_MAP[rawMonth.toLowerCase()];
    if (y >= 2000 && d >= 1 && d <= 31 && m !== undefined) return new Date(y, m, d, hh, mm, ss);
  }

  const clean = ts.replace(/,/g, " ").replace(/\s+/g, " ").trim();
  const parts = clean.split(" ");
  let day = -1, month = -1, year = -1;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], pLow = p.toLowerCase();
    if (/^\d{4}$/.test(p) && parseInt(p, 10) >= 2000) { year = parseInt(p, 10); continue; }
    if (MONTH_MAP[pLow] !== undefined) {
      month = MONTH_MAP[pLow];
      if (i > 0 && /^\d{1,2}$/.test(parts[i - 1])) day = parseInt(parts[i - 1], 10);
      else if (i < parts.length - 1 && /^\d{1,2}$/.test(parts[i + 1])) day = parseInt(parts[i + 1], 10);
      continue;
    }
    const hit = Object.keys(MONTH_MAP).find((k) => pLow.startsWith(k) || k.startsWith(pLow));
    if (hit && month === -1) {
      month = MONTH_MAP[hit];
      if (i > 0 && /^\d{1,2}$/.test(parts[i - 1])) day = parseInt(parts[i - 1], 10);
      else if (i < parts.length - 1 && /^\d{1,2}$/.test(parts[i + 1])) day = parseInt(parts[i + 1], 10);
    }
  }
  if (day >= 1 && day <= 31 && month >= 0 && year >= 2000) return new Date(year, month, day, hh, mm, ss);

  const native = new Date(ts);
  if (!isNaN(native.getTime())) return native;

  return new Date(0);
}

function fmtNum(val: unknown) {
  const n = toNum(val);
  if (n === 0) return "—";
  return n % 1 === 0
    ? n.toLocaleString("en-IN")
    : n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function fmtCurrency(val: unknown) {
  const n = toNum(val);
  if (n === 0) return "—";
  return "\u20B9" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function fmtShort(val: number): string {
  if (val >= 10000000) return "\u20B9" + (val / 10000000).toFixed(1) + "Cr";
  if (val >= 100000) return "\u20B9" + (val / 100000).toFixed(1) + "L";
  if (val >= 1000) return "\u20B9" + (val / 1000).toFixed(1) + "K";
  return fmtCurrency(val);
}

function fmtPDF(val: unknown) {
  const n = toNum(val);
  if (n === 0) return "-";
  return "Rs." + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

const PDF_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fmtTimestampPDF(ts: string): string {
  if (!ts) return "-";
  const d = parseDate(ts);
  if (d.getTime() === 0) return ts.replace(/[^\x00-\x7F\s]/g, "?").trim().slice(0, 22);
  const dd = String(d.getDate()).padStart(2, "0");
  const mon = PDF_MONTHS[d.getMonth()];
  const yr = d.getFullYear();
  const timeMatch = ts.match(/(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp][Mm])?)\s*$/);
  const timePart = timeMatch ? " " + timeMatch[1].trim() : "";
  return `${dd}-${mon}-${yr}${timePart}`;
}

function fmtNowIST(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + (5 * 60 + 30) * 60000);
  const dd = String(ist.getUTCDate()).padStart(2, "0");
  const mon = PDF_MONTHS[ist.getUTCMonth()];
  const yr = ist.getUTCFullYear();
  const hh = ist.getUTCHours();
  const mm = String(ist.getUTCMinutes()).padStart(2, "0");
  const ampm = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 || 12;
  return `${dd}-${mon}-${yr}, ${h12}:${mm} ${ampm} IST`;
}

export default function PersonIssueDashboard() {
  const CURRENT_YEAR = new Date().getFullYear();

  // ── Auth state ───────────────────────────────────────────────────────────
  const [checkingSession, setCheckingSession] = useState(true);
  const [loggedUser, setLoggedUser] = useState<string | null>(null);
  const [userList, setUserList] = useState<string[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);

  // Searchable dropdown state
  const [selectedName, setSelectedName] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showInvalidPopup, setShowInvalidPopup] = useState(false);
  const passcodeInputRef = useRef<HTMLInputElement>(null);

  // ── Dashboard state ──────────────────────────────────────────────────────
  const [data, setData] = useState<IssueRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastSync, setLastSync] = useState("");
  const [apiError, setApiError] = useState<string | null>(null);

  const [selYear, setSelYear] = useState(String(CURRENT_YEAR));
  const [searchTerm, setSearchTerm] = useState("");
  const [selDept, setSelDept] = useState("__all__");
  const [selMachine, setSelMachine] = useState("__all__");
  const [selMachineID, setSelMachineID] = useState("__all__");
  const [selItem, setSelItem] = useState("__all__");
  const [selPerson, setSelPerson] = useState("__all__");
  const [selVendor, setSelVendor] = useState("__all__");
  const [selRKD, setSelRKD] = useState("__all__");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [sortCol, setSortCol] = useState("Timestamp");
  const [sortAsc, setSortAsc] = useState(false);
  const [isTableFullScreen, setIsTableFullScreen] = useState(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // ── Initial load: check existing session + load user list in parallel ────
  useEffect(() => {
    let active = true;

    fetch("/api/users")
      .then((r) => r.json())
      .then((j) => {
        if (active && j.success && Array.isArray(j.users)) {
          setUserList(j.users);
        }
      })
      .catch(() => { })
      .finally(() => {
        if (active) setUsersLoading(false);
      });

    fetch(`/api/issues?year=${CURRENT_YEAR}`)
      .then(async (r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then((j) => {
        if (active && j?.success && j.user) {
          setLoggedUser(j.user);
          setData(j.data || []);
          setLastSync(new Date().toLocaleTimeString("en-IN"));
        }
      })
      .catch(() => { })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [CURRENT_YEAR]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const handleFsChange = () => setIsTableFullScreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => { });
    } else {
      document.exitFullscreen().catch(() => { });
    }
  };

  const toggleTableFullScreen = () => {
    if (!document.fullscreenElement) {
      tableContainerRef.current?.requestFullscreen().catch(() => { });
    } else {
      document.exitFullscreen().catch(() => { });
    }
  };

  // ── Searchable dropdown filtering ────────────────────────────────────────
  const filteredUsers = useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    if (!q) return userList;
    return userList.filter((u) => u.toLowerCase().includes(q));
  }, [userList, nameQuery]);

  const selectUser = (name: string) => {
    setSelectedName(name);
    setNameQuery(name);
    setDropdownOpen(false);
    setLoginError(null);
    setTimeout(() => passcodeInputRef.current?.focus(), 30);
  };

  // ── Login handler ────────────────────────────────────────────────────────
  const attemptLogin = useCallback(
    async (name: string, code: string, silent = false) => {
      if (!name || !code.trim()) {
        if (!silent) setLoginError("Please select your name and enter passcode.");
        return;
      }
      if (!silent) {
        setLoginLoading(true);
        setLoginError(null);
      }
      try {
        const res = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, passcode: code.trim(), year: Number(selYear) }),
        });
        const json = await res.json();
        if (res.ok && json.success) {
          setLoggedUser(json.user);
          setData(json.data || []);
          setLastSync(new Date().toLocaleTimeString("en-IN"));
          setApiError(null);
          setLoginError(null);
          setShowInvalidPopup(false);
        } else if (!silent) {
          if (res.status === 401) {
            setShowInvalidPopup(true);
            setLoginError(null);
          } else {
            setLoginError(json.error || "Invalid passcode.");
          }
        }
      } catch (e: any) {
        if (!silent) setLoginError(e?.message || "Network error");
      } finally {
        if (!silent) setLoginLoading(false);
      }
    },
    [selYear]
  );

  // Instant verification as soon as 4+ characters are entered for a selected user
  useEffect(() => {
    if (loggedUser || !selectedName || passcode.trim().length < 4) return;
    const timer = setTimeout(() => {
      attemptLogin(selectedName, passcode, false);
    }, 180);
    return () => clearTimeout(timer);
  }, [passcode, selectedName, loggedUser, attemptLogin]);

  const isAdmin = loggedUser?.trim().toLowerCase() === "admin";

  const handleLogout = async () => {
    await fetch("/api/logout", { method: "POST" }).catch(() => { });
    setLoggedUser(null);
    setData([]);
    setPasscode("");
    setSelPerson("__all__");
    setSelVendor("__all__");
    setLoginError(null);
  };

  // ── Fetch data when year changes or sync clicked ─────────────────────────
  const fetchData = useCallback(
    async (refresh = false, targetYear = selYear) => {
      if (!loggedUser) return;
      setLoading(true);
      try {
        const base = refresh ? "refresh=1" : `t=${Date.now()}`;
        const res = await fetch(`/api/issues?${base}&year=${targetYear}`);
        if (res.status === 401) {
          setLoggedUser(null);
          return;
        }
        const json = await res.json();
        if (json.success) {
          setData(json.data || []);
          setLastSync(new Date().toLocaleTimeString("en-IN"));
          setApiError(null);
        } else {
          setApiError(json.error || "Failed to load issues");
        }
      } catch (e: any) {
        setApiError(e?.message || "Failed to load issues");
      } finally {
        setLoading(false);
      }
    },
    [loggedUser, selYear]
  );

  // ── Dependent (cascading) dropdown options ───────────────────────────────
  const getOptionsFor = useCallback(
    (
      exclude: "dept" | "machine" | "machineID" | "item" | "person" | "vendor" | "rkd",
      field: keyof IssueRow
    ) => {
      let r = data;
      if (exclude !== "dept" && selDept !== "__all__") r = r.filter((x) => x["Department"]?.trim() === selDept);
      if (exclude !== "machine" && selMachine !== "__all__") r = r.filter((x) => x["Machine Name"]?.trim() === selMachine);
      if (exclude !== "machineID" && selMachineID !== "__all__") r = r.filter((x) => x["Machine ID"]?.trim() === selMachineID);
      if (exclude !== "item" && selItem !== "__all__") r = r.filter((x) => x["Item Name"]?.trim() === selItem);
      if (exclude !== "person" && isAdmin && selPerson !== "__all__") r = r.filter((x) => x["Person Filling Name"]?.trim() === selPerson);
      if (exclude !== "vendor" && isAdmin && selVendor !== "__all__") r = r.filter((x) => x["Vendor Name"]?.trim() === selVendor);
      if (exclude !== "rkd" && selRKD !== "__all__") r = r.filter((x) => x["Store RKD Number"]?.trim() === selRKD);

      if (dateStart || dateEnd) {
        const s = dateStart ? new Date(dateStart + "T00:00:00") : new Date(0);
        const e = dateEnd ? new Date(dateEnd + "T23:59:59") : new Date(8640000000000000);
        r = r.filter((x) => {
          const d = parseDate(x["Timestamp"]);
          return d.getTime() !== 0 && d >= s && d <= e;
        });
      }

      return Array.from(new Set(r.map((row) => String(row[field] || "").trim()).filter(Boolean))).sort();
    },
    [data, selDept, selMachine, selMachineID, selItem, selPerson, selVendor, isAdmin, selRKD, dateStart, dateEnd]
  );

  const deptOpts = useMemo(() => getOptionsFor("dept", "Department"), [getOptionsFor]);
  const machineOpts = useMemo(() => getOptionsFor("machine", "Machine Name"), [getOptionsFor]);
  const machineIDOpts = useMemo(() => getOptionsFor("machineID", "Machine ID"), [getOptionsFor]);
  const itemOpts = useMemo(() => getOptionsFor("item", "Item Name"), [getOptionsFor]);
  const personOpts = useMemo(() => getOptionsFor("person", "Person Filling Name"), [getOptionsFor]);
  const vendorOpts = useMemo(() => getOptionsFor("vendor", "Vendor Name"), [getOptionsFor]);
  const rkdOpts = useMemo(() => getOptionsFor("rkd", "Store RKD Number"), [getOptionsFor]);

  // Clear any dropdown whose selected value is no longer valid under current date/filter constraints
  useEffect(() => {
    if (loading || data.length === 0) return;
    if (selDept !== "__all__" && !deptOpts.includes(selDept)) setSelDept("__all__");
    if (selMachine !== "__all__" && !machineOpts.includes(selMachine)) setSelMachine("__all__");
    if (selMachineID !== "__all__" && !machineIDOpts.includes(selMachineID)) setSelMachineID("__all__");
    if (selItem !== "__all__" && !itemOpts.includes(selItem)) setSelItem("__all__");
    if (selPerson !== "__all__" && !personOpts.includes(selPerson)) setSelPerson("__all__");
    if (selVendor !== "__all__" && !vendorOpts.includes(selVendor)) setSelVendor("__all__");
    if (selRKD !== "__all__" && !rkdOpts.includes(selRKD)) setSelRKD("__all__");
  }, [loading, data.length, selDept, selMachine, selMachineID, selItem, selPerson, selVendor, selRKD, deptOpts, machineOpts, machineIDOpts, itemOpts, personOpts, vendorOpts, rkdOpts]);

  // ── Filter + sort ────────────────────────────────────────────────────────
  const filteredData = useMemo(() => {
    let r = data;
    if (selDept !== "__all__") r = r.filter((x) => x["Department"]?.trim() === selDept);
    if (selMachine !== "__all__") r = r.filter((x) => x["Machine Name"]?.trim() === selMachine);
    if (selMachineID !== "__all__") r = r.filter((x) => x["Machine ID"]?.trim() === selMachineID);
    if (selItem !== "__all__") r = r.filter((x) => x["Item Name"]?.trim() === selItem);
    if (isAdmin && selPerson !== "__all__") r = r.filter((x) => x["Person Filling Name"]?.trim() === selPerson);
    if (isAdmin && selVendor !== "__all__") r = r.filter((x) => x["Vendor Name"]?.trim() === selVendor);
    if (selRKD !== "__all__") r = r.filter((x) => x["Store RKD Number"]?.trim() === selRKD);

    if (dateStart || dateEnd) {
      const s = dateStart ? new Date(dateStart + "T00:00:00") : new Date(0);
      const e = dateEnd ? new Date(dateEnd + "T23:59:59") : new Date(8640000000000000);
      r = r.filter((x) => {
        const d = parseDate(x["Timestamp"]);
        if (d.getTime() === 0) return false;
        return d >= s && d <= e;
      });
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      r = r.filter((x) => Object.values(x).some((v) => String(v).toLowerCase().includes(q)));
    }

    return [...r].sort((a, b) => {
      let va: any = a[sortCol as keyof IssueRow] ?? "";
      let vb: any = b[sortCol as keyof IssueRow] ?? "";
      if (["Require Qty", "Issue Qty", "Price", "Total Price"].includes(sortCol)) {
        va = toNum(va);
        vb = toNum(vb);
      } else if (sortCol === "Timestamp") {
        va = parseDate(String(va)).getTime();
        vb = parseDate(String(vb)).getTime();
      } else {
        va = String(va).toLowerCase();
        vb = String(vb).toLowerCase();
      }
      return va < vb ? (sortAsc ? -1 : 1) : va > vb ? (sortAsc ? 1 : -1) : 0;
    });
  }, [data, selDept, selMachine, selMachineID, selItem, selPerson, selVendor, isAdmin, selRKD, dateStart, dateEnd, searchTerm, sortCol, sortAsc]);

  const kpis = useMemo(
    () => ({
      count: filteredData.length,
      totalIssueQty: filteredData.reduce((s, r) => s + toNum(r["Issue Qty"]), 0),
      totalIndentQty: filteredData.reduce((s, r) => s + toNum(r["Require Qty"]), 0),
      totalPrice: filteredData.reduce((s, r) => s + toNum(r["Total Price"]), 0),
    }),
    [filteredData]
  );

  const handleSort = (col: string) => {
    if (sortCol === col) setSortAsc(!sortAsc);
    else {
      setSortCol(col);
      setSortAsc(false);
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setSelDept("__all__");
    setSelMachine("__all__");
    setSelMachineID("__all__");
    setSelItem("__all__");
    setSelPerson("__all__");
    setSelVendor("__all__");
    setSelRKD("__all__");
    setDateStart("");
    setDateEnd("");
    const yr = String(CURRENT_YEAR);
    if (selYear !== yr) {
      setSelYear(yr);
      fetchData(false, yr);
    }
  };

  // ── PDF Export (no Vendor Name, Rate, or Price) ──────────────────────────
  const handleExportPDF = async () => {
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const now = fmtNowIST();

    doc.setFillColor(28, 28, 30);
    doc.rect(0, 0, pageW, 18, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(`Store Issue Register — ${loggedUser}`, pageW / 2, 8, { align: "center" });
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.text(`Year: ${selYear}  |  Generated: ${now}  |  Records: ${filteredData.length}`, pageW / 2, 14, {
      align: "center",
    });

    autoTable(doc, {
      startY: 22,
      head: [
        isAdmin
          ? ["#", "Timestamp", "Department", "Item Name", "Machine", "Machine ID", "RKD Number", "Person", "Vendor Name", "Indent Qty", "Issue Qty", "Rate", "Total Price"]
          : ["#", "Timestamp", "Department", "Item Name", "Machine", "Machine ID", "RKD Number", "Indent Qty", "Issue Qty"],
      ],
      body: filteredData.map((r, i) =>
        isAdmin
          ? [
              i + 1,
              fmtTimestampPDF(r["Timestamp"]),
              r["Department"],
              r["Item Name"],
              r["Machine Name"],
              r["Machine ID"],
              r["Store RKD Number"],
              r["Person Filling Name"],
              r["Vendor Name"] || "-",
              fmtNum(r["Require Qty"]),
              fmtNum(r["Issue Qty"]),
              fmtPDF(r["Price"]),
              fmtPDF(r["Total Price"]),
            ]
          : [
              i + 1,
              fmtTimestampPDF(r["Timestamp"]),
              r["Department"],
              r["Item Name"],
              r["Machine Name"],
              r["Machine ID"],
              r["Store RKD Number"],
              fmtNum(r["Require Qty"]),
              fmtNum(r["Issue Qty"]),
            ]
      ),
      headStyles: { fillColor: [28, 28, 30], textColor: 255, fontStyle: "bold", fontSize: 7 },
      bodyStyles: { fontSize: 7, textColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [252, 252, 246] },
      foot: [
        isAdmin
          ? ["", "", "", "", "", "", "", "", "TOTAL", fmtNum(kpis.totalIndentQty), fmtNum(kpis.totalIssueQty), "", fmtPDF(kpis.totalPrice)]
          : ["", "", "", "", "", "", "TOTAL", fmtNum(kpis.totalIndentQty), fmtNum(kpis.totalIssueQty)],
      ],
      footStyles: { fillColor: [245, 197, 32], textColor: [28, 28, 30], fontStyle: "bold", fontSize: 7.5 },
      margin: { left: 5, right: 5 },
    });
    doc.save(`RKD_Issue_Register_${loggedUser}_${selYear}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const COLS = [
    { label: "#", key: "_sno" },
    { label: "Timestamp", key: "Timestamp" },
    { label: "Department", key: "Department" },
    { label: "Item Name", key: "Item Name" },
    { label: "Machine", key: "Machine Name" },
    { label: "Machine ID", key: "Machine ID" },
    { label: "RKD No.", key: "Store RKD Number" },
    ...(isAdmin ? [{ label: "Person", key: "Person Filling Name" }, { label: "Vendor Name", key: "Vendor Name" }] : []),
    { label: "Indent Qty", key: "Require Qty" },
    { label: "Issue Qty", key: "Issue Qty" },
    ...(isAdmin ? [{ label: "Rate", key: "Price" }, { label: "Total Price", key: "Total Price" }] : []),
  ];

  // ── Checking session ─────────────────────────────────────────────────────
  if (checkingSession) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.appCard}>
          <div className={styles.loaderCenter}>
            <Loader2 className={styles.spin} size={30} />
            <p>Loading Issue Dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  // ── Login Gate ───────────────────────────────────────────────────────────
  if (!loggedUser) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.appCard}>
          <div className={styles.loginBackdrop}>
            <form
              className={styles.loginCard}
              onSubmit={(e) => {
                e.preventDefault();
                attemptLogin(selectedName, passcode, false);
              }}
            >
              <div className={styles.loginHeader}>
                <img src={RKD_LOGO_URL} alt="RKD Logo" className={styles.loginLogo} />
                <h1 className={styles.loginTitle}>Issue Register Login</h1>
                <p className={styles.loginSub}>Select Responsible Person &amp; enter your Passcode</p>
              </div>

              {loginError && <div className={styles.errorBanner}>⚠️ {loginError}</div>}

              {/* Searchable Dropdown */}
              <div className={styles.fieldGroup} ref={dropdownRef}>
                <label className={styles.fieldLabel}>
                  <User size={14} /> Responsible Person
                </label>
                <div className={styles.dropdownBox}>
                  <div className={styles.dropdownInputWrap}>
                    <Search size={16} style={{ color: "#94a3b8", flexShrink: 0 }} />
                    <input
                      type="text"
                      className={styles.dropdownInput}
                      placeholder={usersLoading ? "Loading users..." : "Search & select your name..."}
                      value={nameQuery}
                      onFocus={() => setDropdownOpen(true)}
                      onChange={(e) => {
                        setNameQuery(e.target.value);
                        setSelectedName("");
                        setDropdownOpen(true);
                        setHighlightIdx(0);
                        setLoginError(null);
                      }}
                      onKeyDown={(e) => {
                        if (!dropdownOpen) {
                          if (e.key === "ArrowDown") setDropdownOpen(true);
                          return;
                        }
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          setHighlightIdx((i) => Math.min(i + 1, filteredUsers.length - 1));
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          setHighlightIdx((i) => Math.max(i - 1, 0));
                        } else if (e.key === "Enter" && filteredUsers[highlightIdx]) {
                          e.preventDefault();
                          selectUser(filteredUsers[highlightIdx]);
                        }
                      }}
                      autoComplete="off"
                    />
                    {nameQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setNameQuery("");
                          setSelectedName("");
                          setDropdownOpen(true);
                        }}
                        style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", padding: 0, display: "flex" }}
                        aria-label="Clear name"
                      >
                        <X size={15} />
                      </button>
                    )}
                    <ChevronDown size={16} style={{ color: "#94a3b8", flexShrink: 0 }} />
                  </div>

                  {dropdownOpen && (
                    <div className={styles.dropdownList}>
                      {usersLoading ? (
                        <div className={styles.dropdownItem} style={{ color: "#94a3b8" }}>
                          Loading names...
                        </div>
                      ) : filteredUsers.length === 0 ? (
                        <div className={styles.dropdownItem} style={{ color: "#94a3b8" }}>
                          No matching person found
                        </div>
                      ) : (
                        filteredUsers.map((u, idx) => (
                          <div
                            key={u}
                            className={`${styles.dropdownItem} ${idx === highlightIdx || u === selectedName ? styles.dropdownItemActive : ""
                              }`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectUser(u);
                            }}
                          >
                            <span>{u}</span>
                            {u === selectedName && <Check size={15} />}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Passcode Input */}
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>
                  <Lock size={14} /> Passcode (4-Digit)
                </label>
                <div className={styles.dropdownInputWrap}>
                  <input
                    ref={passcodeInputRef}
                    type={showPasscode ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={4}
                    className={styles.dropdownInput}
                    placeholder="Enter 4-digit passcode"
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      setLoginError(null);
                    }}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", padding: 0, display: "flex" }}
                    aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                  >
                    {showPasscode ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <span style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 500 }}>
                  Always 4 digits — dashboard opens automatically once entered.
                </span>
              </div>

              {loginLoading && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontSize: "0.85rem", fontWeight: 700, color: "#4f46e5" }}>
                  <Loader2 size={16} className={styles.spin} /> Opening Dashboard...
                </div>
              )}
            </form>
          </div>
        </div>

        {showInvalidPopup && (
          <div
            className={styles.modalOverlay}
            onClick={() => {
              setShowInvalidPopup(false);
              setPasscode("");
              setTimeout(() => passcodeInputRef.current?.focus(), 20);
            }}
          >
            <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalIconWrap}>
                <ShieldAlert size={24} />
              </div>
              <h2 className={styles.modalTitle}>Invalid Passcode</h2>
              <p className={styles.modalDesc}>
                The passcode you entered is incorrect. Please contact the{" "}
                <strong>Store Incharge</strong> to get your valid passcode.
              </p>
              <button
                type="button"
                className={styles.modalBtn}
                onClick={() => {
                  setShowInvalidPopup(false);
                  setPasscode("");
                  setTimeout(() => passcodeInputRef.current?.focus(), 20);
                }}
              >
                Try Again
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── Logged-In Dashboard ──────────────────────────────────────────────────
  return (
    <div className={styles.pageContainer}>
      <div className={styles.appCard}>
        {/* Header */}
        <div className={styles.appHeader}>
          <div className={styles.brandGroup}>
            <img src={RKD_LOGO_URL} alt="RKD Logo" className={styles.brandLogo} />
            <div>
              <h1 className={styles.brandTitle}>Store Miscellaneous System</h1>
              <div className={styles.brandSub}>
                <span className={styles.userBadge}>
                  <User size={12} /> Welcome, {loggedUser}
                </span>
                <span>• Issue Register</span>
              </div>
            </div>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              onClick={() => fetchData(true)}
              className={styles.syncPill}
              title="Refresh data from Google Sheets"
            >
              <RefreshCw size={13} className={loading ? styles.spin : ""} />
              <span>{lastSync ? `Synced ${lastSync}` : "Sync"}</span>
            </button>
            <button
              type="button"
              onClick={toggleFullScreen}
              className={styles.iconBtn}
              title="Full Screen"
              aria-label="Toggle Full Screen"
            >
              <Maximize size={16} />
            </button>
            <button type="button" onClick={handleLogout} className={styles.logoutBtn}>
              <LogOut size={14} /> Logout
            </button>
          </div>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {apiError && <div className={styles.errorBanner}>⚠️ {apiError}</div>}

          {/* Top Toolbar: Left Compact Filters + Right Centered Stat Scorecards */}
          <div className={styles.topToolbar}>
            <div className={styles.filterPanel}>
              <select
                className={styles.filterInput}
                value={selYear}
                onChange={(e) => {
                  const y = e.target.value;
                  setSelYear(y);
                  setDateStart("");
                  setDateEnd("");
                  fetchData(false, y);
                }}
                title="Year"
              >
                {[2024, 2025, 2026, 2027].map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                    {y === CURRENT_YEAR ? " ★" : ""}
                  </option>
                ))}
              </select>

              <select className={styles.filterInput} value={selDept} onChange={(e) => setSelDept(e.target.value)}>
                <option value="__all__">Department</option>
                {deptOpts.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select className={styles.filterInput} value={selMachine} onChange={(e) => setSelMachine(e.target.value)}>
                <option value="__all__">Machine</option>
                {machineOpts.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select className={styles.filterInput} value={selMachineID} onChange={(e) => setSelMachineID(e.target.value)}>
                <option value="__all__">Machine ID</option>
                {machineIDOpts.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select className={styles.filterInput} value={selItem} onChange={(e) => setSelItem(e.target.value)}>
                <option value="__all__">Item Name</option>
                {itemOpts.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              {isAdmin && (
                <select className={styles.filterInput} value={selPerson} onChange={(e) => setSelPerson(e.target.value)}>
                  <option value="__all__">Person (All)</option>
                  {personOpts.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              )}

              {isAdmin && (
                <select className={styles.filterInput} value={selVendor} onChange={(e) => setSelVendor(e.target.value)}>
                  <option value="__all__">Vendor (All)</option>
                  {vendorOpts.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              )}

              <select className={styles.filterInput} value={selRKD} onChange={(e) => setSelRKD(e.target.value)}>
                <option value="__all__">RKD No.</option>
                {rkdOpts.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <ModernDatePicker
                dateStart={dateStart}
                dateEnd={dateEnd}
                onChange={(start, end) => {
                  setDateStart(start);
                  setDateEnd(end);
                }}
              />

              <div className={styles.filterActions}>
                <button type="button" onClick={resetFilters} className={styles.resetBtn}>
                  ↺ Reset
                </button>
                <button type="button" onClick={handleExportPDF} className={styles.exportBtn}>
                  <Download size={13} /> PDF
                </button>
              </div>
            </div>

            {/* Compact Centered KPI Scorecards on Right */}
            <div className={styles.kpiStrip}>
              <div className={styles.miniBlobCard} data-color="blue">
                <div className={styles.miniBlobTitle}>Total Entries</div>
                <div className={styles.miniBlobSub}>Records Found</div>
                <div className={styles.miniBlobPill}>
                  <span className={styles.miniBlobPillText}>{kpis.count.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className={styles.miniBlobCard} data-color="pink">
                <div className={styles.miniBlobTitle}>Total Issue Qty</div>
                <div className={styles.miniBlobSub}>Units Issued</div>
                <div className={styles.miniBlobPill}>
                  <span className={styles.miniBlobPillText}>{kpis.totalIssueQty.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className={styles.miniBlobCard} data-color="yellow">
                <div className={styles.miniBlobTitle}>Total Indent Qty</div>
                <div className={styles.miniBlobSub}>Requested Units</div>
                <div className={styles.miniBlobPill}>
                  <span className={styles.miniBlobPillText}>{kpis.totalIndentQty.toLocaleString("en-IN")}</span>
                </div>
              </div>

              {isAdmin && (
                <div className={styles.miniBlobCard} data-color="green">
                  <div className={styles.miniBlobTitle}>Total Price</div>
                  <div className={styles.miniBlobSub}>Total Cost</div>
                  <div className={styles.miniBlobPill}>
                    <span className={styles.miniBlobPillText}>{fmtShort(kpis.totalPrice)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Table Card */}
          <div
            ref={tableContainerRef}
            className={`${styles.tableCard} ${isTableFullScreen ? styles.tableCardFullscreen : ""}`}
          >
            <div className={styles.tableHeaderBar}>
              <div className={styles.tableTitleGroup}>
                {isTableFullScreen && (
                  <img src={RKD_LOGO_URL} alt="RKD Logo" style={{ height: "28px", objectFit: "contain" }} />
                )}
                <FileText size={16} />
                <span>Issue Register</span>
                <span className={styles.countBadge}>{filteredData.length}</span>
              </div>

              <div className={styles.tableTools}>
                <div className={styles.searchBox}>
                  <Search size={14} style={{ color: "#94a3b8" }} />
                  <input
                    type="text"
                    placeholder="Search..."
                    className={styles.searchInput}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={toggleTableFullScreen}
                  className={styles.iconBtn}
                  title="Table Full Screen"
                  aria-label="Toggle Table Full Screen"
                >
                  {isTableFullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
              </div>
            </div>

            <div className={styles.tableScrollArea}>
              {loading ? (
                <div className={styles.loaderCenter}>
                  <Loader2 className={styles.spin} size={28} />
                  <p>Loading {selYear} data...</p>
                </div>
              ) : filteredData.length === 0 ? (
                <div className={styles.loaderCenter}>
                  <FileText size={36} opacity={0.3} />
                  <p style={{ margin: 0, fontWeight: 600 }}>No records match the selected filters.</p>
                </div>
              ) : (
                <table className={styles.reportTable}>
                  <thead>
                    <tr>
                      {COLS.map((col) => (
                        <th
                          key={col.key}
                          style={{ cursor: col.key !== "_sno" ? "pointer" : "default", userSelect: "none" }}
                          onClick={col.key !== "_sno" ? () => handleSort(col.key) : undefined}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
                            {col.label}
                            {sortCol === col.key && (
                              <span style={{ opacity: 0.7, fontSize: "0.7rem" }}>{sortAsc ? "↑" : "↓"}</span>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredData.map((row, idx) => (
                      <tr key={row._rowIdx}>
                        <td style={{ color: "#94a3b8", fontWeight: 600 }}>{idx + 1}</td>
                        <td className={styles.timestampCell}>
                          {row["Timestamp"] || "—"}
                        </td>
                        <td className={styles.wrapCellCompact}>{row["Department"] || "—"}</td>
                        <td className={styles.wrapCell} style={{ fontWeight: 600, color: "#1e293b" }}>
                          {row["Item Name"] || "—"}
                        </td>
                        <td className={styles.wrapCellCompact}>{row["Machine Name"] || "—"}</td>
                        <td className={styles.wrapCellNarrow} style={{ fontFamily: "var(--font-geist-mono), monospace" }}>
                          {row["Machine ID"] || "—"}
                        </td>
                        <td>
                          <span className={styles.rkdPill}>{row["Store RKD Number"] || "—"}</span>
                        </td>
                        {isAdmin && <td className={styles.wrapCell}>{row["Person Filling Name"] || "—"}</td>}
                        {isAdmin && <td className={styles.wrapCell}>{row["Vendor Name"] || "—"}</td>}
                        <td>{fmtNum(row["Require Qty"])}</td>
                        <td style={{ fontWeight: 700, color: "#0f172a" }}>
                          {fmtNum(row["Issue Qty"])}
                        </td>
                        {isAdmin && (
                          <td style={{ color: "#64748b" }}>{fmtCurrency(row["Price"])}</td>
                        )}
                        {isAdmin && (
                          <td style={{ fontWeight: 700, color: "#4f46e5" }}>
                            {fmtCurrency(row["Total Price"])}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className={styles.tableFooter}>
                    <tr>
                      <td colSpan={isAdmin ? 9 : 7} style={{ textAlign: "center", fontWeight: 800, color: "#334155", fontSize: "0.76rem", padding: "12px 14px" }}>
                        TOTALS — {filteredData.length} entries · {selYear}
                      </td>
                      <td style={{ textAlign: "center", fontWeight: 800, color: "#334155", padding: "12px 14px" }}>
                        {fmtNum(kpis.totalIndentQty)}
                      </td>
                      <td style={{ textAlign: "center", fontWeight: 800, color: "#0f172a", padding: "12px 14px" }}>
                        {fmtNum(kpis.totalIssueQty)}
                      </td>
                      {isAdmin && (
                        <td style={{ textAlign: "center", color: "#94a3b8", padding: "12px 14px" }}>—</td>
                      )}
                      {isAdmin && (
                        <td style={{ textAlign: "center", fontWeight: 900, color: "#4f46e5", fontSize: "0.88rem", padding: "12px 14px" }}>
                          {fmtCurrency(kpis.totalPrice)}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
