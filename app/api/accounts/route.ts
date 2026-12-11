import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { readSales } from "@/lib/sales";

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
