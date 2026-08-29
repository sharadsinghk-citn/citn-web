"use client";

import SocialManager, { YOUTUBE_CONFIG } from "@/components/admin/SocialManager";

export default function AdminVideosPage() {
  return <SocialManager config={YOUTUBE_CONFIG} />;
}
