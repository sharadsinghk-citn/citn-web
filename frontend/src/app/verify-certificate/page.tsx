"use client";

import { useState } from "react";
import {
  Award,
  Search,
  Loader2,
  BadgeCheck,
  XCircle,
  ShieldCheck,
} from "lucide-react";

interface VerifiedCertificate {
  CertificateNumber: string;
  StudentName: string;
  RegistrationNumber?: string;
  CourseName?: string;
  CertificateType?: string;
  Grade?: string;
  IssueDate?: string;
  GeneratedOn?: string;
  Status: string;
}

const TYPE_LABELS: Record<string, string> = {
  basic: "Basic Certificate",
  account: "Accounts Certificate",
  diploma: "Diploma Certificate",
  diploma_with_image: "Diploma With Image",
  certificate_with_image: "Certificate With Image",
};

const formatDate = (d?: string | null) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d;
  }
};

export default function VerifyCertificatePage() {
  const [certNo, setCertNo] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    valid: boolean;
    message: string;
    certificate?: VerifiedCertificate;
  } | null>(null);

  const verify = async (e?: React.FormEvent) => {
    e?.preventDefault();

    const trimmed = certNo.trim();
    if (!trimmed) return;

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch(
        `/api/public/certificate/verify/${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({
        valid: false,
        message: "Verification service unavailable. Please try again later.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="bg-[#fafafa] min-h-screen">
      <section className="mesh-grid">
        <div className="page-wrap pt-28 pb-12 md:pt-32">
          <p className="eyebrow">Certificate Verification</p>
          <h1 className="rule-title mt-4 display-title">
            Verify a CITN certificate
          </h1>
          <p className="muted-copy mt-4 max-w-2xl">
            Every certificate issued by CITN Institute carries a unique
            Certificate ID (for example{" "}
            <span className="font-mono font-semibold">CERT-2026-000123</span>).
            Enter it below to confirm the certificate is genuine.
          </p>
        </div>
      </section>

      <section className="page-wrap pb-20">
        <div className="max-w-2xl">
          {/* SEARCH FORM */}
          <form
            onSubmit={verify}
            className="bg-white border rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={certNo}
                onChange={(e) => setCertNo(e.target.value)}
                placeholder="Enter Certificate ID e.g. CERT-2026-000123"
                className="border rounded-xl pl-10 pr-3 py-3 w-full font-mono text-sm uppercase"
                aria-label="Certificate ID"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !certNo.trim()}
              className="bg-black text-white px-6 py-3 rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Verifying…
                </>
              ) : (
                <>
                  <ShieldCheck size={18} /> Verify
                </>
              )}
            </button>
          </form>

          {/* RESULT */}
          {result && (
            <div
              className={`mt-6 rounded-2xl border p-6 ${
                result.valid
                  ? "bg-green-50 border-green-200"
                  : "bg-red-50 border-red-200"
              }`}
            >
              <div className="flex items-center gap-3 mb-1">
                {result.valid ? (
                  <BadgeCheck className="text-green-600" size={26} />
                ) : (
                  <XCircle className="text-red-600" size={26} />
                )}
                <h2
                  className={`text-lg font-bold ${
                    result.valid ? "text-green-800" : "text-red-800"
                  }`}
                >
                  {result.valid
                    ? "Certificate Verified"
                    : "Verification Failed"}
                </h2>
              </div>
              <p
                className={`text-sm mb-4 ${
                  result.valid ? "text-green-700" : "text-red-700"
                }`}
              >
                {result.message}
              </p>

              {result.certificate && (
                <div className="bg-white rounded-xl border p-5">
                  <div className="flex items-center gap-3 mb-4 pb-4 border-b">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                      <Award className="text-white" size={22} />
                    </div>
                    <div>
                      <p className="font-bold text-gray-900">
                        {result.certificate.StudentName}
                      </p>
                      <p className="font-mono text-xs text-gray-500">
                        {result.certificate.CertificateNumber}
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                    {[
                      ["Course", result.certificate.CourseName || "—"],
                      [
                        "Certificate Type",
                        TYPE_LABELS[result.certificate.CertificateType || ""] ||
                          result.certificate.CertificateType ||
                          "—",
                      ],
                      ["Registration No.", result.certificate.RegistrationNumber || "—"],
                      ["Grade", result.certificate.Grade || "—"],
                      [
                        "Issue Date",
                        formatDate(
                          result.certificate.IssueDate ||
                            result.certificate.GeneratedOn
                        ),
                      ],
                      ["Status", result.certificate.Status],
                    ].map(([label, value]) => (
                      <div key={label as string}>
                        <dt className="text-gray-500">{label}</dt>
                        <dd className="font-medium text-gray-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-gray-500 mt-6">
            Verification only confirms details printed on the certificate. No
            private student information is shared. For any query, contact
            info@citn.in.
          </p>
        </div>
      </section>
    </main>
  );
}
