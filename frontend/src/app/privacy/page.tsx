import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy policy of CITN Institute.",
};

export default function PrivacyPage() {
  return (
    <main className="bg-[#fafafa]">
      <section className="page-wrap max-w-3xl pt-28 pb-20 md:pt-32">
        <p className="eyebrow">Legal</p>
        <h1 className="mt-4 display-title">Privacy Policy</h1>
        <div className="mt-8 space-y-4 text-sm leading-relaxed text-neutral-600">
          <p>
            CITN Institute collects only the information needed to respond to
            admissions enquiries and to operate student, teacher and admin
            accounts.
          </p>
          <p>
            Enquiry forms may include your name, phone number, email and
            message. This information is used to contact you about courses and
            is not sold to third parties.
          </p>
          <p>
            Portal accounts are managed by the institute. For access or
            deletion requests, call +91 99110 11767 or write to info@citn.in.
          </p>
        </div>
      </section>
    </main>
  );
}
