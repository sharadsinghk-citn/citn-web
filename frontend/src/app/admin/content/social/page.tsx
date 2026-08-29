"use client";

import SocialManager, { INSTAGRAM_CONFIG } from "@/components/admin/SocialManager";

export default function AdminSocialPage() {
  return <SocialManager config={INSTAGRAM_CONFIG} />;
}
