"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Product = { barcode: string; name: string; price: number; quantity: number; category: string };
type BillItem = Product & { billQuantity: number };

export default function BillingPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [barcode, setBarcode] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [items, setItems] = useState<BillItem[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const total = useMemo(() => items.reduce((sum, item) => sum + item.price * item.billQuantity, 0), [items]);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" }).then((r) => setAuthenticated(r.ok)).catch(() => setAuthenticated(false)).finally(() => setChecking(false));
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Login failed.");
      setAuthenticated(true); setPassword("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Login failed."); }
    finally { setBusy(false); }
  }

  async function addItem(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/products?barcode=" + encodeURIComponent(barcode.trim()), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Product not found.");
      const product = data.product as Product;
      const amount = Number(quantity);
      if (!Number.isInteger(amount) || amount < 1) throw new Error("Enter a valid quantity.");
      setItems((current) => {
        const existing = current.find((item) => item.barcode === product.barcode);
        if (existing) return current.map((item) => item.barcode === product.barcode ? { ...item, billQuantity: item.billQuantity + amount } : item);
        return [...current, { ...product, billQuantity: amount }];
      });
      setBarcode(""); setQuantity("1"); setMessage(product.name + " added to bill.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add item."); }
    finally { setBusy(false); }
  }

  async function updateAccounts() {
    if (!items.length || !window.confirm("Confirm this bill and add ₹" + total.toFixed(2) + " to Accounts?")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: items.map((item) => ({ barcode: item.barcode, quantity: item.billQuantity })) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update accounts.");
      setItems([]); setMessage("Bill saved. Accounts updated successfully.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update accounts."); }
    finally { setBusy(false); }
  }

  if (checking) return <main className="shell subpage"><p className="muted">Checking admin access…</p></main>;
  return <main className="shell subpage">
    <header className="topbar"><Link className="brand" href="/">my<span>shop</span></Link><Link className="back-link" href="/">← All tools</Link></header>
    <section className="page-heading"><p className="eyebrow">TOOL 03</p><h1>Billing</h1><p>Add products one by one and prepare the customer bill.</p></section>
    {!authenticated ? <section className="panel auth-panel"><div className="lock-symbol">⌑</div><h2>Admin access required</h2><p className="muted">Log in to create and record bills.</p><form className="stack-form" onSubmit={login}><label htmlFor="billing-password">Admin password</label><input id="billing-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Enter admin password" /><button className="button primary full" disabled={busy}>{busy ? "Verifying…" : "Unlock billing"}</button></form>{message && <p className="form-message error-text">{message}</p>}</section> : <>
      <section className="panel add-panel"><h2>Add item</h2><form className="stack-form" onSubmit={addItem}><label htmlFor="bill-barcode">Product barcode</label><input id="bill-barcode" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Enter or scan barcode manually" required /><div className="form-columns"><div><label htmlFor="bill-quantity">Quantity</label><input id="bill-quantity" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></div><div className="bill-add-action"><label>&nbsp;</label><button className="button secondary full" disabled={busy}>Add item</button></div></div></form></section>
      <section className="panel bill-panel"><div className="result-head"><div><p className="eyebrow">CURRENT BILL</p><h2>Bill items ({items.length})</h2></div><button className="text-button" type="button" onClick={() => setItems([])} disabled={!items.length}>Clear bill</button></div>
        {items.length === 0 ? <p className="muted">No items added yet. Enter a product barcode above to begin.</p> : <div className="bill-items">{items.map((item) => <div className="bill-item" key={item.barcode}><div className="bill-item-info"><strong>{item.name}</strong><span>{item.barcode} · ₹{item.price.toFixed(2)} × {item.billQuantity}</span></div><strong>₹{(item.price * item.billQuantity).toFixed(2)}</strong><button className="text-button remove-item" type="button" onClick={() => setItems((current) => current.filter((x) => x.barcode !== item.barcode))}>Remove</button></div>)}</div>}
        <div className="bill-total"><span>TOTAL</span><strong>₹{total.toFixed(2)}</strong></div>
        <button className="button primary full" type="button" onClick={updateAccounts} disabled={busy || !items.length}>{busy ? "Saving bill…" : "Update Accounts"}</button>
        {message && <p className={message.includes("successfully") || message.includes("added to bill") ? "form-message success-text" : "form-message error-text"} role="status">{message}</p>}
      </section>
    </>}
    <footer className="footer">MYSHOP <span>•</span> BILLING</footer>
  </main>;
}
