"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Product = {
  barcode: string;
  name: string;
  price: number;
  quantity: number;
  category?: string;
};

export default function StocksPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadStocks() {
    const response = await fetch("/api/products", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load stocks.");
    setProducts(Array.isArray(data.products) ? data.products : []);
  }

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then(async (response) => {
        if (response.ok) {
          setAuthenticated(true);
          await loadStocks();
        }
      })
      .catch(() => setMessage("Could not check admin access."))
      .finally(() => setChecking(false));
  }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Login failed.");
      await loadStocks();
      setAuthenticated(true);
      setPassword("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load stocks.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshStocks() {
    setBusy(true);
    setMessage("");
    try {
      await loadStocks();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not refresh stocks.");
    } finally {
      setBusy(false);
    }
  }

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      product.name.toLowerCase().includes(term) ||
      product.barcode.toLowerCase().includes(term) ||
      (product.category || "").toLowerCase().includes(term)
    );
  }, [products, search]);

  const totalUnits = useMemo(
    () => products.reduce((sum, product) => sum + product.quantity, 0),
    [products]
  );

  if (checking) {
    return <main className="shell subpage"><p className="muted">Checking admin access…</p></main>;
  }

  return (
    <main className="shell subpage">
      <header className="topbar">
        <Link className="brand" href="/">my<span>shop</span></Link>
        <Link className="back-link" href="/">← All tools</Link>
      </header>

      <section className="page-heading">
        <p className="eyebrow">TOOL 05</p>
        <h1>Stocks</h1>
        <p>View all registered products and their available quantities.</p>
      </section>

      {!authenticated ? (
        <section className="panel auth-panel">
          <div className="lock-symbol">⌑</div>
          <h2>Admin access required</h2>
          <p className="muted">Enter your shop admin password to view inventory.</p>
          <form className="stack-form" onSubmit={login}>
            <label htmlFor="stocks-password">Admin password</label>
            <input
              id="stocks-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              placeholder="Enter admin password"
            />
            <button className="button primary full" disabled={busy}>
              {busy ? "Verifying…" : "Unlock stocks"}
            </button>
          </form>
          {message && <p className="form-message error-text">{message}</p>}
        </section>
      ) : (
        <>
          <section className="stocks-summary">
            <div className="accounts-total">
              <span>REGISTERED PRODUCTS</span>
              <strong>{products.length}</strong>
            </div>
            <div className="accounts-count">
              <span>TOTAL UNITS IN STOCK</span>
              <strong>{totalUnits}</strong>
            </div>
          </section>

          <section className="panel stocks-panel">
            <div className="result-head">
              <div>
                <p className="eyebrow">INVENTORY</p>
                <h2>All products</h2>
              </div>
              <button type="button" className="text-button" onClick={refreshStocks} disabled={busy}>
                {busy ? "Refreshing…" : "Refresh"}
              </button>
            </div>

            <input
              className="stocks-search"
              type="search"
              aria-label="Search products"
              placeholder="Search by product name, barcode or category"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {filteredProducts.length === 0 ? (
              <p className="muted">
                {products.length === 0 ? "No products registered yet. Add products to see them here." : "No products match your search."}
              </p>
            ) : (
              <div className="stocks-list">
                {filteredProducts.map((product) => (
                  <article className="stock-row" key={product.barcode}>
                    <div className="stock-product-info">
                      <strong>{product.name}</strong>
                      <span>{product.barcode}{product.category ? " · " + product.category : ""}</span>
                    </div>
                    <div className="stock-quantity">
                      <strong>{product.quantity}</strong>
                      <span>available</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <p className="stocks-result-count">Showing {filteredProducts.length} of {products.length} products</p>
          </section>
          {message && <p className="form-message error-text" role="status">{message}</p>}
        </>
      )}

      <footer className="footer">MYSHOP <span>•</span> STOCKS</footer>
    </main>
  );
}
