"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Sale = { id: string; total: number; createdAt: string; items: { name: string; quantity: number; lineTotal: number }[] };

export default function AccountsPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [sales, setSales] = useState<Sale[]>([]);
  const [total, setTotal] = useState(0);
  const [billCount, setBillCount] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadAccounts() {
    const response = await fetch("/api/accounts", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load accounts.");
    setSales(data.sales); setTotal(data.totalSales); setBillCount(data.billCount);
  }

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" }).then(async (r) => {
      if (r.ok) { setAuthenticated(true); await loadAccounts(); }
    }).catch(() => setMessage("Could not load accounts.")).finally(() => setChecking(false));
  }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Login failed.");
      await loadAccounts(); setAuthenticated(true); setPassword("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Login failed."); }
    finally { setBusy(false); }
  }

  if (checking) return <main className="shell subpage"><p className="muted">Loading accounts…</p></main>;
  return <main className="shell subpage">
    <header className="topbar"><Link className="brand" href="/">my<span>shop</span></Link><Link className="back-link" href="/">← All tools</Link></header>
    <section className="page-heading"><p className="eyebrow">TOOL 04</p><h1>Accounts</h1><p>Track the total sales recorded from completed bills.</p></section>
    {!authenticated ? <section className="panel auth-panel"><div className="lock-symbol">⌑</div><h2>Admin access required</h2><p className="muted">Enter your shop admin password to view accounts.</p><form className="stack-form" onSubmit={login}><label htmlFor="accounts-password">Admin password</label><input id="accounts-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Enter admin password" /><button className="button primary full" disabled={busy}>{busy ? "Verifying…" : "Unlock accounts"}</button></form>{message && <p className="form-message error-text">{message}</p>}</section> : <>
      <section className="accounts-summary"><div className="accounts-total"><span>TOTAL SALES</span><strong>₹{total.toFixed(2)}</strong><small>All completed bills</small></div><div className="accounts-count"><span>COMPLETED BILLS</span><strong>{billCount}</strong></div></section>
      <section className="panel accounts-history"><div className="result-head"><div><p className="eyebrow">TRANSACTION RECORD</p><h2>Recent bills</h2></div><button type="button" className="text-button" onClick={() => { setBusy(true); loadAccounts().catch((e) => setMessage(e.message)).finally(() => setBusy(false)); }}>{busy ? "Refreshing…" : "Refresh"}</button></div>
        {sales.length === 0 ? <p className="muted">No sales recorded yet. Completed bills will appear here.</p> : <div className="sales-list">{sales.map((sale) => <article className="sale-record" key={sale.id}><div className="result-head"><strong>Bill · {new Date(sale.createdAt).toLocaleString("en-IN")}</strong><strong>₹{sale.total.toFixed(2)}</strong></div><p>{sale.items.map((item) => item.name + " × " + item.quantity).join(" · ")}</p></article>)}</div>}
      </section>
    </>}
    <footer className="footer">MYSHOP <span>•</span> ACCOUNTS</footer>
  </main>;
}
