"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";

type Product = { barcode: string; name: string; price: number; quantity: number; category: string };
type BillItem = Product & { billQuantity: number };
type ScannerControls = Awaited<ReturnType<BrowserMultiFormatReader["decodeFromVideoDevice"]>>;

export default function BillingPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [barcode, setBarcode] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [stockMessage, setStockMessage] = useState("");
  const [items, setItems] = useState<BillItem[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<ScannerControls | null>(null);
  const scanHandledRef = useRef(false);
  const total = useMemo(() => items.reduce((sum, item) => sum + item.price * item.billQuantity, 0), [items]);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" }).then((r) => setAuthenticated(r.ok)).catch(() => setAuthenticated(false)).finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const value = barcode.trim();
    if (!value) {
      setPreviewProduct(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/products?barcode=" + encodeURIComponent(value), { cache: "no-store" });
        const data = await response.json();
        if (!cancelled) setPreviewProduct(response.ok ? (data.product as Product) : null);
      } catch {
        if (!cancelled) setPreviewProduct(null);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [barcode]);

  useEffect(() => {
    if (!scannerOpen || !videoRef.current) return;
    let cancelled = false;
    scanHandledRef.current = false;
    setScanMessage("");
    setScanning(true);

    async function startScanner() {
      try {
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints(
          {
            audio: false,
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          videoRef.current!,
          (result) => {
            if (!result || scanHandledRef.current) return;
            scanHandledRef.current = true;
            const value = result.getText();
            controlsRef.current?.stop();
            controlsRef.current = null;
            setBarcode(value);
            setScanMessage("Barcode scanned. Set the quantity and add the item.");
            setScannerOpen(false);
            setScanning(false);
          },
        );
        if (cancelled) controls.stop();
        else controlsRef.current = controls;
      } catch {
        if (!cancelled) {
          setScanning(false);
          setScanMessage("Camera could not start. Allow camera access or enter the barcode manually.");
        }
      }
    }

    void startScanner();
    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [scannerOpen]);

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
      const alreadyInBill = items.find((item) => item.barcode === product.barcode)?.billQuantity ?? 0;
      const remaining = product.quantity - alreadyInBill;
      if (amount > remaining) throw new Error("Only " + remaining + " more units of " + product.name + " can be added. Available stock: " + product.quantity + ".");
      setItems((current) => {
        const existing = current.find((item) => item.barcode === product.barcode);
        if (existing) return current.map((item) => item.barcode === product.barcode ? { ...item, billQuantity: item.billQuantity + amount } : item);
        return [...current, { ...product, billQuantity: amount }];
      });
      setBarcode(""); setQuantity("1"); setPreviewProduct(null); setStockMessage(""); setMessage(product.name + " added to bill.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add item."); }
    finally { setBusy(false); }
  }

  function changeItemQuantity(barcodeValue: string, change: number) {
    setItems((current) => current.flatMap((item) => {
      if (item.barcode !== barcodeValue) return [item];
      const nextQuantity = item.billQuantity + change;
      if (nextQuantity <= 0) return [];
      if (nextQuantity > item.quantity) {
        setMessage("Only " + item.quantity + " units of " + item.name + " are available in stock.");
        return [item];
      }
      setMessage("");
      return [{ ...item, billQuantity: nextQuantity }];
    }));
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
      <section className="panel add-panel"><h2>Add item</h2><form className="stack-form" onSubmit={addItem}><label htmlFor="bill-barcode">Product barcode</label><button type="button" className="button secondary full" onClick={() => { setScanMessage(""); setScannerOpen((open) => !open); }}>{scannerOpen ? "Close barcode scanner" : "▦  Scan barcode with camera"}</button>{scannerOpen && <div className="add-scanner"><div className="camera-frame"><video ref={videoRef} className={scanning ? "camera-video active" : "camera-video"} muted playsInline autoPlay />{!scanning && <div className="camera-placeholder"><span>▦</span><p>Starting camera…</p></div>}{scanning && <div className="scan-guide"><span>Align the barcode inside this area</span><i /></div>}</div><p className="muted">Point the rear camera at the product barcode and hold steady.</p></div>}{scanMessage && <p className={scanMessage.startsWith("Camera") ? "form-message error-text" : "form-message success-text"} role="status">{scanMessage}</p>}<input id="bill-barcode" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Barcode will appear here after scanning" required />{stockMessage && <p className="form-message error-text" role="status">{stockMessage}</p>}<div className="form-columns"><div><label htmlFor="bill-quantity">Quantity</label><input id="bill-quantity" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></div><div className="bill-add-action"><label>&nbsp;</label><button className="button secondary full" disabled={busy}>Add item</button></div></div></form>{previewProduct && <p className="available-quantity" role="status">Available quantity: <strong>{Math.max(0, previewProduct.quantity - (items.find((item) => item.barcode === previewProduct.barcode)?.billQuantity ?? 0))}</strong></p>}</section>
      <section className="panel bill-panel"><div className="result-head"><div><p className="eyebrow">CURRENT BILL</p><h2>Bill items ({items.length})</h2></div><button className="text-button" type="button" onClick={() => setItems([])} disabled={!items.length}>Clear bill</button></div>
        {items.length === 0 ? <p className="muted">No items added yet. Enter a product barcode above to begin.</p> : <div className="bill-items">{items.map((item) => <div className="bill-item" key={item.barcode}><div className="bill-item-info"><strong>{item.name}</strong><span>{item.barcode} · ₹{item.price.toFixed(2)} each</span></div><div className="bill-quantity-control"><button type="button" aria-label={"Decrease " + item.name + " quantity"} onClick={() => changeItemQuantity(item.barcode, -1)}>−</button><strong>{item.billQuantity}</strong><button type="button" aria-label={"Increase " + item.name + " quantity"} onClick={() => changeItemQuantity(item.barcode, 1)} disabled={item.billQuantity >= item.quantity}>+</button></div><strong className="bill-item-subtotal">₹{(item.price * item.billQuantity).toFixed(2)}</strong></div>)}</div>}
        <div className="bill-total"><span>TOTAL</span><strong>₹{total.toFixed(2)}</strong></div>
        <button className="button primary full" type="button" onClick={updateAccounts} disabled={busy || !items.length}>{busy ? "Saving bill…" : "Update Accounts"}</button>
        {message && <p className={message.includes("successfully") || message.includes("added to bill") ? "form-message success-text" : "form-message error-text"} role="status">{message}</p>}
      </section>
    </>}
    <footer className="footer">MYSHOP <span>•</span> BILLING</footer>
  </main>;
}
