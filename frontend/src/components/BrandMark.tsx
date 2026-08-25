import Image from "next/image";
import Link from "next/link";

export default function BrandMark({
  compact = false,
  light = false,
  href = "/",
}: {
  compact?: boolean;
  light?: boolean;
  href?: string;
}) {
  const content = (
    <span className="flex items-center gap-2.5">
      <span className={`inline-flex ${light ? "bg-white p-0.5" : ""}`}>
        <Image
          src="/logo2.png"
          alt="CITN logo"
          width={compact ? 36 : 44}
          height={compact ? 36 : 44}
          className="h-9 w-9 object-contain sm:h-11 sm:w-11"
          priority
        />
      </span>
      <span className="leading-tight">
        <span
          className={`block text-sm font-semibold sm:text-[15px] ${
            light ? "text-white" : "text-neutral-950"
          }`}
        >
          Centre For Information
        </span>
        <span
          className={`block text-[11px] sm:text-xs ${
            light ? "text-white/70" : "text-neutral-500"
          }`}
        >
          Technology And Network
        </span>
      </span>
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} className="shrink-0">
      {content}
    </Link>
  );
}
