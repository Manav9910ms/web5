import { get, put } from "@vercel/blob";

export type Product = {
  barcode: string;
  name: string;
  price: number;
  quantity: number;
  category: string;
  createdAt: string;
  updatedAt: string;
};

const CATALOG_PATH = "myshop/products.json";

export async function readProducts(): Promise<Product[]> {
  const blob = await get(CATALOG_PATH, { access: "private" });
  if (!blob || blob.statusCode !== 200) return [];
  const text = await new Response(blob.stream).text();
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("Product catalogue format is invalid.");
  return parsed as Product[];
}

export async function writeProducts(products: Product[]) {
  await put(CATALOG_PATH, JSON.stringify(products, null, 2), {
    access: "private",
    allowOverwrite: true,
    contentType: "application/json"
  });
}