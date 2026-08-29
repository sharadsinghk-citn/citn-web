"use client";

import Link from "next/link";

const cards = [
  { href: "/admin/content/gallery", title: "Gallery", body: "Upload and publish campus photos" },
  { href: "/admin/content/social", title: "Social media", body: "Instagram posts and reels" },
  { href: "/admin/content/videos", title: "YouTube videos", body: "Videos from the institution's YouTube channel" },
  { href: "/admin/content/homepage", title: "Homepage", body: "Hero slides and promotions" },
  { href: "/admin/content/media", title: "Media library", body: "Shared images and videos" },
];

export default function ContentHomePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Content management</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="rounded-xl border bg-white p-5 hover:border-orange-300">
            <h2 className="font-semibold">{card.title}</h2>
            <p className="mt-1 text-sm text-neutral-500">{card.body}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
