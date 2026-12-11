"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";

type ScannerControls = Awaited<ReturnType<BrowserMultiFormatReader["decodeFromVideoDevice"]>>;

export default function AddProductPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [barcode, setBarcode] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<ScannerControls | null>(null);
  const scanHandledRef = useRef(false);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((response) => setAuthenticated(response.ok))
      .catch(() => setAuthenticated(false))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!scannerOpen || !videoRef.current) return;
    let cancelled = false;
    scanHandledRef.current = false;
    setScanMessage("");
    setScanning(true);

    async function start() {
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
            setScanMessage("Barcode captured. You can now complete the product details.");
            setScannerOpen(false);
            setScanning(false);
          },
        );
        if (cancelled) controls.stop();
        else controlsRef.current = controls;
      } catch {
        if (!cancelled) {
          setScanning(false);
          setScanMessage("Camera could not start. Check camera permission or enter the barcode manually.");
        }
      }
    }

    void start();
    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [scannerOpen]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Login failed.");
      setAuthenticated(true); setPassword(""); setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Login failed.");
    } finally { setBusy(false); }
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/products", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode, name, price: Number(price), quantity: Number(quantity), category })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save product.");
      setMessage("Product registered successfully.");
      setBarcode(""); setName(""); setPrice(""); setQuantity("1"); setCategory("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save product.");
    } finally { setBusy(false); }
  }

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    setAuthenticated(false);
  }

  return (
    <main className="shell subpage">
      <header className="topbar">
        <Link className="brand" href="/">my<span>shop</span></Link>
        <Link className="back-link" href="/">← All tools</Link>
      </header>
      <section className="page-heading">
        <p className="eyebrow">TOOL 02</p>
        <h1>Add Product</h1>
        <p>Register a barcode and save its product details.</p>
      </section>
      {checking ? <div className="panel"><p className="muted">Checking admin access…</p></div> : !authenticated ? (
        <section className="panel auth-panel">
          <div className="lock-symbol">⌑</div>
          <h2>Admin access required</h2>
          <p className="muted">Enter your shop admin password to continue.</p>
          <form className="stack-form" onSubmit={login}>
            <label htmlFor="password">Admin password</label>
            <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter admin password" required autoComplete="current-password" />
            <button className="button primary full" disabled={busy}>{busy ? "Verifying…" : "Unlock product registration"}</button>
          </form>
          {message && <p className="form-message error-text" role="alert">{message}</p>}
        </section>
      ) : (
        <section className="panel add-panel">
          <div className="result-head"><div><p className="eyebrow">ADMIN MODE</p><h2>Product information</h2></div><button type="button" className="text-button" onClick={logout}>Log out</button></div>
          <form className="stack-form" onSubmit={saveProduct}>
            <label htmlFor="new-barcode">Barcode ID *</label>
            <button type="button" className="button secondary full" onClick={() => { setScanMessage(""); setScannerOpen((open) => !open); }}>
              {scannerOpen ? "Close barcode scanner" : "▦  Scan barcode with camera"}
            </button>
            {scannerOpen && (
              <div className="add-scanner">
                <div className="camera-frame">
                  <video ref={videoRef} className={scanning ? "camera-video active" : "camera-video"} muted playsInline autoPlay />
                  {!scanning && <div className="camera-placeholder"><span>▦</span><p>Starting camera…</p></div>}
                  {scanning && <div className="scan-guide"><span>Align the barcode inside this area</span><i /></div>}
                </div>
                <p className="muted">Point the rear camera at the product barcode and hold steady.</p>
              </div>
            )}
            {scanMessage && <p className="form-message success-text" role="status">{scanMessage}</p>}
            <input id="new-barcode" value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="Barcode will appear here after scanning" required maxLength={80} />
            <label htmlFor="product-name">Product name *</label>
            <input id="product-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Parle-G 100g" required maxLength={100} />
            <div className="form-columns">
              <div><label htmlFor="price">Price (₹) *</label><input id="price" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" required /></div>
              <div><label htmlFor="quantity">Quantity *</label><input id="quantity" type="number" min="0" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></div>
            </div>
            <label htmlFor="category">Category (optional)</label>
            <input id="category" value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Grocery" maxLength={60} />
            <button className="button primary full" disabled={busy}>{busy ? "Saving…" : "Save product"}</button>
          </form>
          {message && <p className={message.includes("successfully") ? "form-message success-text" : "form-message error-text"} role="status">{message}</p>}
        </section>
      )}
      <footer className="footer">MYSHOP <span>•</span> PRODUCT REGISTRATION</footer>
    </main>
  );
}