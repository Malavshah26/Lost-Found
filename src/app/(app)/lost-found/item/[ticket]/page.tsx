import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findItem } from "./lookup";

type Props = { params: Promise<{ ticket: string }> };

// Titles carry the tag number and item name only, never contact details (SPEC §5).
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await findItem((await params).ticket);
  return { title: item ? `${item.ticket} · ${item.title}` : "Not found · Lost & Found" };
}

export default async function ItemPage({ params }: Props) {
  const item = await findItem((await params).ticket);
  if (!item) notFound();
  return null; // the sheet is drawn by the board in ../../layout.tsx
}
