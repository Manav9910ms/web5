import Link from "next/link";

const tools = [
  { number: "01", title: "Barcode Scanner", description: "Scan a product barcode and instantly view its saved details.", href: "/scan", action: "Open scanner", symbol: "▦" },
  { number: "02", title: "Add Product", description: "Register a new barcode and save product information.", href: "/add", action: "Add a product", symbol: "+" },
  { number: "03", title: "Billing", description: "Add products one by one, calculate the bill and update accounts.", href: "/billing", action: "Create a bill", symbol: "₹" },
  { number: "04", title: "Accounts", description: "View total sales and your completed bill records.", href: "/accounts", action: "View accounts", symbol: "▤" },
  { number: "05", title: "Stocks", description: "View every registered product and its available quantity.", href: "/stocks", action: "View stocks", symbol: "▥" }
];

export default function HomePage() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/">my<span>shop</span></Link>
        <span className="topbar-note">SHOP TOOLS</span>
      </header>
      <section className="hero">
        <p className="eyebrow">YOUR SHOP, SIMPLIFIED</p>
        <h1>What would you like<br />to do today?</h1>
        <p className="hero-copy">Choose a tool to get started.</p>
      </section>
      <section className="tool-list" aria-label="Shop tools">
        {tools.map((tool) => (
          <Link className="tool-card" href={tool.href} key={tool.number}>
            <div className="tool-symbol">{tool.symbol}</div>
            <div className="tool-main">
              <span className="tool-number">TOOL {tool.number}</span>
              <h2>{tool.title}</h2>
              <p>{tool.description}</p>
            </div>
            <span className="tool-action">{tool.action} <span aria-hidden="true">↗</span></span>
          </Link>
        ))}
      </section>
      <footer className="footer">MYSHOP <span>•</span> MADE FOR YOUR STORE</footer>
    </main>
  );
}