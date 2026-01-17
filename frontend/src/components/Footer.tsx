"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { 
  Phone, 
  Mail, 
  Clock, 
  Facebook, 
  Twitter, 
  Instagram, 
  Youtube,
  BookOpen,
  GraduationCap,
  Users,
  Shield,
  ArrowRight,
  Building,
  Calendar
} from "lucide-react";

export default function Footer() {
  const pathname = usePathname();

  // Hide footer for admin, teachers and students routes (including all sub-routes)
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/student")
  ) {
    return null;
  }

  const quickLinks = [
    { name: "Home", href: "/" },
    { name: "About Us", href: "/about" },
    { name: "Courses", href: "/courses" },
    { name: "Admissions", href: "/admissions" },
    { name: "Gallery", href: "/gallery" },
    { name: "Contact", href: "/contact" },
  ];

  const socialLinks = [
    { icon: <Facebook size={18} />, href: "#", label: "Facebook" },
    { icon: <Twitter size={18} />, href: "#", label: "Twitter" },
    { icon: <Instagram size={18} />, href: "#", label: "Instagram" },
    { icon: <Youtube size={18} />, href: "#", label: "YouTube" },
  ];

  return (
    <footer className="bg-gray-900 text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Logo & About */}
          <div>
            <div className="flex items-center gap-4 mb-4">
              <div className="relative w-14 h-14">
                <Image 
                  src="/logo2.png" 
                  alt="CITN Logo" 
                  fill
                  className="object-contain"
                />
              </div>

              <div>
                <h3 className="text-2xl font-bold ">Centre For Information </h3>
                <p className="text-gray-400 text-sm flex items-center gap-1">
                  Technology And Network
                </p>
              </div>
            </div>

            <p className="text-gray-300 text-sm">
              Centre for Information Technology and Network providing quality 
              computer education, certifications and academic support since 2006.
            </p>

            <div className="flex gap-3 mt-5">
              {socialLinks.map((social, index) => (
                <a
                  key={index}
                  href={social.href}
                  aria-label={social.label}
                  className="p-2 bg-gray-800 hover:bg-amber-600 rounded-lg transition"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-lg font-semibold mb-4">Quick Links</h4>
            <ul className="space-y-2 text-sm">
              {quickLinks.map((link, index) => (
                <li key={index}>
                  <Link
                    href={link.href}
                    className="flex items-center gap-2 text-gray-300 hover:text-amber-400 transition group"
                  >
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition" />
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="text-lg font-semibold mb-4">Contact Us</h4>

            <div className="space-y-3 text-sm text-gray-300">
              <div className="flex items-center gap-2">
                <Building size={16} className="text-amber-400" />
                Asola Fatehpur Beri, New Delhi, India
              </div>

              <div className="flex items-center gap-2">
                <Phone size={16} className="text-amber-400" />
                +91-9911011767
              </div>

              <div className="flex items-center gap-2">
                <Mail size={16} className="text-amber-400" />
                contact@citn.edu
              </div>

              <div className="flex items-center gap-2">
                <Clock size={16} className="text-amber-400" />
                Mon - Sat : 9:00 AM - 7:00 PM
              </div>
            </div>

            <div className="mt-5 p-3 bg-gray-800 rounded-lg">
              <p className="text-sm">
                <Shield size={14} className="inline text-amber-400 mr-1" />
                Registered under Government of NCT of Delhi
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-6 border-t border-gray-700 text-center text-gray-500 text-sm">
          <p className="mt-3">
            © {new Date().getFullYear()} CITN. All rights reserved.
          </p>
        </div>

      </div>
    </footer>
  );
}
