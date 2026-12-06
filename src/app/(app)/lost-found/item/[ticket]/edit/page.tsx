import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findItem } from "../lookup";

type Props = { params: Promise<{ ticket: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await findItem((await params).ticket);
  return { title: item ? `Edit ${item.ticket}` : "Not found · Lost & Found" };
}

export default async function EditPage({ params }: Props) {
  const item = await findItem((await params).ticket);
  if (!item) notFound();
  return null; // the edit form is drawn by the board in ../../../layout.tsx
}
