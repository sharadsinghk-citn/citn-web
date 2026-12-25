"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "@/components/BrandMark";

export default function Footer() {
  const pathname = usePathname();

  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/student")
  ) {
    return null;
  }

  return (
    <footer className="citn-public-footer relative border-t-4 border-orange-500 bg-[#171717] text-white">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <BrandMark light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/55">
              Practical computer education in Asola Fatehpur Beri, South Delhi.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-medium text-white/80">Links</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/55">
              <li>
                <Link href="/about" className="hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/courses" className="hover:text-white">
                  Courses
                </Link>
              </li>
              <li>
                <Link href="/admissions" className="hover:text-white">
                  Admissions
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-medium text-white/80">Legal</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/55">
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-medium text-white/80">Contact</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/55">
              <li>
                <Link href="/contact" className="hover:text-white">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-white">
                  Gallery
                </Link>
              </li>
              <li>
                <a href="tel:+919911011767" className="hover:text-white">
                  +91 99110 11767
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-white/10 pt-6 text-center text-xs text-white/40">
          © {new Date().getFullYear()} Centre For Information Technology And Network. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
