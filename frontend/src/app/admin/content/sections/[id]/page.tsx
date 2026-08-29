"use client";

import { useParams } from "next/navigation";
import PageSectionEditor from "@/components/admin/PageSectionEditor";

export default function AdminPageSectionEdit() {
  const params = useParams<{ id: string }>();
  const id = Number(Array.isArray(params?.id) ? params.id[0] : params?.id);
  if (!Number.isFinite(id)) {
    return <p className="py-10 text-center text-sm text-rose-600">Invalid section id.</p>;
  }
  return <PageSectionEditor sectionId={id} />;
}
