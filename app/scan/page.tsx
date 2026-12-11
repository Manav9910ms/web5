"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";

type Product = {
  barcode: string; name: string; price: number; quantity: number; category: string;
};

type ScannerControls = Awaited<ReturnType<BrowserMultiFormatReader["decodeFromVideoDevice"]>>;

export default function ScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<ScannerControls | null>(null);
  const scanHandledRef = useRef(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" }).then((response) => setAuthenticated(response.ok)).catch(() => setAuthenticated(false)).finally(() => setChecking(false));
  }, []);

  useEffect(() => () => { controlsRef.current?.stop(); }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setAuthBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Login failed.");
      setAuthenticated(true);
      setPassword("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Login failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function lookup(value: string) {
    const code = value.trim();
    if (!code) return;
    setBarcode(code);
    setLoading(true);
    setMessage("");
    setProduct(null);
    try {
      const response = await fetch(`/api/products?barcode=${encodeURIComponent(code)}`, { cache: "no-store" });
      const data = await response.json();
      if (response.ok && data.product) setProduct(data.product);
      else setMessage(data.error || "This barcode is not registered yet.");
    } catch {
      setMessage("Could not reach MyShop. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function startScanner() {
    if (!videoRef.current || scanning) return;
    setMessage("");
    setProduct(null);
    scanHandledRef.current = false;
    try {
      const reader = new BrowserMultiFormatReader();
      setScanning(true);
      const controls = await reader.decodeFromConstraints(
        {
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        videoRef.current,
        (result) => {
          if (!result || scanHandledRef.current) return;
          scanHandledRef.current = true;
          const code = result.getText();
          controlsRef.current?.stop();
          controlsRef.current = null;
          setScanning(false);
          void lookup(code);
        },
      );
      controlsRef.current = controls;
      if (scanHandledRef.current) {
        controls.stop();
        controlsRef.current = null;
      }
    } catch {
      controlsRef.current?.stop();
      controlsRef.current = null;
      setScanning(false);
      setMessage("Camera could not start. Allow camera access or enter the barcode manually.");
    }
  }

  function stopScanner() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
  }

  if (checking) return <main className="shell subpage"><p className="muted">Checking admin access…</p></main>;

  if (!authenticated) return (
    <main className="shell subpage">
      <header className="topbar"><Link className="brand" href="/">my<span>shop</span></Link><Link className="back-link" href="/">← All tools</Link></header>
      <section className="page-heading"><p className="eyebrow">TOOL 01</p><h1>Barcode Scanner</h1><p>Admin password is required to scan or look up products.</p></section>
      <section className="panel auth-panel"><div className="lock-symbol">⌑</div><h2>Admin access required</h2><p className="muted">Enter your MyShop admin password to continue.</p><form className="stack-form" onSubmit={login}><label htmlFor="scanner-password">Admin password</label><input id="scanner-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="Enter admin password" /><button className="button primary full" disabled={authBusy}>{authBusy ? "Verifying…" : "Unlock scanner"}</button></form>{message && <p className="form-message error-text" role="alert">{message}</p>}</section>
      <footer className="footer">MYSHOP <span>•</span> BARCODE LOOKUP</footer>
    </main>
  );

  return (
    <main className="shell subpage">
      <header className="topbar">
        <Link className="brand" href="/">my<span>shop</span></Link>
        <Link className="back-link" href="/">← All tools</Link>
      </header>
      <section className="page-heading">
        <p className="eyebrow">TOOL 01</p>
        <h1>Barcode Scanner</h1>
        <p>Scan a product barcode to find its saved details.</p>
      </section>
      <section className="panel scanner-panel">
        <div className="camera-frame">
          <video ref={videoRef} className={scanning ? "camera-video active" : "camera-video"} muted playsInline autoPlay />
          {!scanning && <div className="camera-placeholder"><span>▦</span><p>Camera preview will appear here</p></div>}
          {scanning && <div className="scan-guide"><span>Align the barcode inside this area</span><i /></div>}
        </div>
        <div className="button-row">
          {!scanning ? <button className="button primary" onClick={startScanner}>Start camera scanner</button> : <button className="button secondary" onClick={stopScanner}>Stop scanner</button>}
        </div>
        <div className="or-divider"><span>OR ENTER MANUALLY</span></div>
        <form className="lookup-form" onSubmit={(event) => { event.preventDefault(); void lookup(barcode); }}>
          <label htmlFor="barcode">Barcode number</label>
          <div className="input-row">
            <input id="barcode" value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="Enter barcode ID" inputMode="numeric" />
            <button className="button primary" disabled={loading || !barcode.trim()}>{loading ? "Checking…" : "Find product"}</button>
          </div>
        </form>
      </section>
      {message && <div className="notice error" role="status">{message}</div>}
      {product && <section className="panel product-result">
        <div className="result-head"><div><p className="eyebrow">PRODUCT FOUND</p><h2>{product.name}</h2></div><span className="found-badge">REGISTERED</span></div>
        <div className="details-grid">
          <div><span>BARCODE</span><strong>{product.barcode}</strong></div>
          <div><span>PRICE</span><strong>₹{product.price.toFixed(2)}</strong></div>
          <div><span>QUANTITY</span><strong>{product.quantity}</strong></div>
          <div><span>CATEGORY</span><strong>{product.category || "—"}</strong></div>
        </div>
      </section>}
      <footer className="footer">MYSHOP <span>•</span> BARCODE LOOKUP</footer>
    </main>
  );
}
