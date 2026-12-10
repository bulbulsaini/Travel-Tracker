import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCircle2, Clock3, XCircle } from "lucide-react";
import api from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";

type Tone = "approved" | "rejected" | "pending";
type Item = { id: string; key: string; tone: Tone; title: string; detail: string };

const route = (r: any) => `${r.fromLocation} → ${r.toLocation}`;
const name = (r: any) => r.employeeName || r.employee?.name || "An employee";

// Updates on the user's own travel requests.
const ownItem = (r: any): Item => ({
  id: r.id,
  key: `${r.id}:${r.status}`,
  tone: r.status === "APPROVED" ? "approved" : r.status === "REJECTED" ? "rejected" : "pending",
  title:
    r.status === "APPROVED"
      ? "Your travel request has been approved."
      : r.status === "REJECTED"
        ? "Your travel request was rejected."
        : r.status === "PENDING_HOD"
          ? "Your travel request is awaiting HOD approval."
          : r.status === "PENDING_DIRECTOR"
            ? "Your travel request is awaiting Director approval."
            : "Your travel request is awaiting Travel Manager processing.",
  detail: route(r),
});

const approvalItem = (r: any): Item => ({
  id: r.id,
  key: `${r.id}:approval`,
  tone: "pending",
  title: `${name(r)} is waiting for your approval.`,
  detail: route(r),
});

const managerItem = (r: any): Item => {
  const warned = !!r.ticketWarnings?.length;
  return {
    id: r.id,
    key: `${r.id}:${r.ticketFile || "no-ticket"}`,
    tone: warned ? "rejected" : "pending",
    title: warned
      ? `Check the ticket from ${name(r)}: it has warnings.`
      : r.ticketFile
        ? `${name(r)} uploaded a ticket.`
        : `${name(r)}'s request is approved and awaiting a ticket.`,
    detail: route(r),
  };
};

const list = async (url: string): Promise<any[]> => {
  const { data } = await api.get(url);
  return Array.isArray(data) ? data : [];
};

async function loadItems(role: string): Promise<Item[]> {
  if (role === "ADMIN") {
    return (await list("/admin/pending-users")).map((u) => ({
      id: u.id,
      key: `${u.id}:signup`,
      tone: "pending",
      title: `${u.name} is waiting for account approval.`,
      detail: u.email,
    }));
  }
  if (role === "DIRECTOR") return (await list("/travel/director/pending")).map(approvalItem);
  if (role === "TRAVEL_MANAGER") return (await list("/travel/manager/pending")).map(managerItem);
  if (role === "HOD") {
    const [pending, own] = await Promise.all([list("/travel/hod/pending"), list("/travel/my")]);
    return [...pending.map(approvalItem), ...own.map(ownItem)];
  }
  return (await list("/travel/my")).map(ownItem);
}

const tones = {
  approved: { Icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950" },
  rejected: { Icon: XCircle, cls: "bg-rose-50 text-rose-600 dark:bg-rose-950" },
  pending: { Icon: Clock3, cls: "bg-amber-50 text-amber-600 dark:bg-amber-950" },
};

export default function NotificationBell({ onSelect }: { onSelect?: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const seenKey = `seenNotifications:${user?.email}`;
  const [seen, setSeen] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(seenKey) || "[]");
    } catch {
      return [];
    }
  });

  const refresh = useCallback(async () => {
    if (!user?.role) return;
    try {
      setItems(await loadItems(user.role));
    } catch {
      // Keep the last list; the next refresh will try again.
    }
  }, [user?.role]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  // While the list is open, everything in it counts as read.
  useEffect(() => {
    if (!open) return;
    const keys = items.map((i) => i.key);
    setSeen(keys);
    try {
      localStorage.setItem(seenKey, JSON.stringify(keys));
    } catch {
      // Storage unavailable.
    }
  }, [open, items, seenKey]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = items.filter((i) => !seen.includes(i.key)).length;

  return (
    <div ref={ref} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => {
          if (!open) void refresh();
          setOpen(!open);
        }}
        aria-label={`Notifications${unread ? `, ${unread} new` : ""}`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,80vw)] overflow-hidden rounded-xl border border-slate-200 bg-white text-left text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <h2 className="border-b border-slate-100 px-4 py-3 text-base font-semibold dark:border-slate-800">Notifications</h2>
          {items.length === 0 ? (
            <div className="px-4 py-5 text-sm text-slate-500 dark:text-slate-400">No notifications.</div>
          ) : (
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {items.map((item) => {
                const { Icon, cls } = tones[item.tone];
                return (
                  <button
                    type="button"
                    key={item.key}
                    onClick={() => {
                      setOpen(false);
                      if (onSelect) onSelect();
                      else navigate(`/dashboard/request/${item.id}`);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${cls}`}>
                      <Icon size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{item.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">{item.detail}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
