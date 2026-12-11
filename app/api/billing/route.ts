import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { isAdminRequest } from "@/lib/auth";
import { readProducts, writeProducts } from "@/lib/products";
import { readSales, writeSales, type SaleItem } from "@/lib/sales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  try {
    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
      return NextResponse.json({ error: "Add at least one item to the bill." }, { status: 400 });
    }
    const products = await readProducts();
    const requested = new Map<string, number>();
    for (const entry of body.items) {
      const barcode = typeof entry?.barcode === "string" ? entry.barcode.trim() : "";
      const quantity = Number(entry?.quantity);
      if (!barcode || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000000) {
        return NextResponse.json({ error: "A bill item has an invalid barcode or quantity." }, { status: 400 });
      }
      requested.set(barcode, (requested.get(barcode) ?? 0) + quantity);
    }

    const items: SaleItem[] = [];
    for (const [barcode, quantity] of requested) {
      const product = products.find((item) => item.barcode === barcode);
      if (!product) return NextResponse.json({ error: `Product not found: ${barcode}` }, { status: 404 });
      if (quantity > product.quantity) return NextResponse.json({ error: `Only ${product.quantity} units of ${product.name} are available.` }, { status: 409 });
      items.push({ barcode, name: product.name, price: product.price, quantity, lineTotal: Number((product.price * quantity).toFixed(2)) });
    }
    const total = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    const sales = await readSales();
    const sale = { id: randomUUID(), items, total, createdAt: new Date().toISOString() };
    sales.push(sale);
    await writeSales(sales);
    for (const item of items) {
      const product = products.find((entry) => entry.barcode === item.barcode);
      if (product) product.quantity -= item.quantity;
    }
    await writeProducts(products);
    return NextResponse.json({ success: true, sale }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not update accounts. Check the Vercel Blob connection and try again." }, { status: 503 });
  }
}
