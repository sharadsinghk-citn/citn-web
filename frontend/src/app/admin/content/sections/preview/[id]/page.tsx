"use client";

import { useParams } from "next/navigation";
import SectionPreview from "@/components/admin/SectionPreview";

export default function AdminPageSectionPreview() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id ?? "";
  if (!id) {
    return <p className="py-10 text-center text-sm text-rose-600">Invalid section id.</p>;
  }
  return <SectionPreview sectionId={String(id)} />;
}
