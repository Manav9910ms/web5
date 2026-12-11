import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { readProducts, writeProducts, type Product } from "@/lib/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const barcode = request.nextUrl.searchParams.get("barcode")?.trim();
  try {
    const products = await readProducts();
    if (!barcode) {
      if (!isAdminRequest(request)) {
        return NextResponse.json({ error: "Admin login required." }, { status: 401 });
      }
      return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
    }
    if (barcode.length > 80) {
      return NextResponse.json({ error: "Enter a valid barcode ID." }, { status: 400 });
    }
    const product = products.find((item) => item.barcode === barcode);
    if (!product) return NextResponse.json({ error: "Product not registered. Ask the admin to add it." }, { status: 404 });
    return NextResponse.json({ product }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Product storage is not ready. Check the Vercel Blob connection." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }
  try {
    const body = await request.json();
    const barcode = typeof body.barcode === "string" ? body.barcode.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const price = Number(body.price);
    const quantity = Number(body.quantity);

    if (!barcode || barcode.length > 80) return NextResponse.json({ error: "Barcode ID is required (maximum 80 characters)." }, { status: 400 });
    if (!name || name.length > 100) return NextResponse.json({ error: "Product name is required (maximum 100 characters)." }, { status: 400 });
    if (!Number.isFinite(price) || price < 0 || price > 100000000) return NextResponse.json({ error: "Enter a valid product price." }, { status: 400 });
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 10000000) return NextResponse.json({ error: "Enter a valid whole-number quantity." }, { status: 400 });
    if (category.length > 60) return NextResponse.json({ error: "Category must be 60 characters or fewer." }, { status: 400 });

    const products = await readProducts();
    if (products.some((item) => item.barcode === barcode)) {
      return NextResponse.json({ error: "Barcode ID already exists." }, { status: 409 });
    }
    const now = new Date().toISOString();
    const product: Product = { barcode, name, price, quantity, category, createdAt: now, updatedAt: now };
    products.push(product);
    await writeProducts(products);
    return NextResponse.json({ success: true, product }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save the product. Check that Vercel Blob is connected and try again." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }
  try {
    const body = await request.json();
    const barcode = typeof body.barcode === "string" ? body.barcode.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const quantity = Number(body.quantity);

    if (!barcode || barcode.length > 80) return NextResponse.json({ error: "A valid barcode ID is required." }, { status: 400 });
    if (!name || name.length > 100) return NextResponse.json({ error: "Product name is required (maximum 100 characters)." }, { status: 400 });
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 10000000) return NextResponse.json({ error: "Enter a valid whole-number quantity." }, { status: 400 });

    const products = await readProducts();
    const index = products.findIndex((item) => item.barcode === barcode);
    if (index === -1) return NextResponse.json({ error: "Product not found." }, { status: 404 });

    products[index] = { ...products[index], name, quantity, updatedAt: new Date().toISOString() };
    await writeProducts(products);
    return NextResponse.json({ success: true, product: products[index] });
  } catch {
    return NextResponse.json({ error: "Could not update the product. Check the Vercel Blob connection and try again." }, { status: 503 });
  }
}
