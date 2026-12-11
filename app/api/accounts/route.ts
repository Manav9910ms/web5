import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { readProducts, writeProducts } from "@/lib/products";
import { readSales, writeSales } from "@/lib/sales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  try {
    const sales = await readSales();
    const totalSales = Number(sales.reduce((sum, sale) => sum + sale.total, 0).toFixed(2));
    return NextResponse.json({ totalSales, billCount: sales.length, sales: [...sales].reverse() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load accounts. Check the Vercel Blob connection." }, { status: 503 });
  }
}


export async function DELETE(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id || id.length > 100) return NextResponse.json({ error: "A valid bill ID is required." }, { status: 400 });

    const sales = await readSales();
    const saleIndex = sales.findIndex((sale) => sale.id === id);
    if (saleIndex === -1) return NextResponse.json({ error: "Bill not found. Refresh accounts and try again." }, { status: 404 });

    const sale = sales[saleIndex];
    const products = await readProducts();
    for (const item of sale.items) {
      const product = products.find((entry) => entry.barcode === item.barcode);
      if (product) product.quantity += item.quantity;
    }

    sales.splice(saleIndex, 1);
    await writeProducts(products);
    await writeSales(sales);
    return NextResponse.json({ success: true, deletedBillId: id });
  } catch {
    return NextResponse.json({ error: "Could not delete the bill. Check the Vercel Blob connection and try again." }, { status: 503 });
  }
}
