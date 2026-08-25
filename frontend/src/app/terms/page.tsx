import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of service of CITN Institute.",
};

export default function TermsPage() {
  return (
    <main className="bg-[#fafafa]">
      <section className="page-wrap max-w-3xl pt-28 pb-20 md:pt-32">
        <p className="eyebrow">Legal</p>
        <h1 className="mt-4 display-title">Terms of Service</h1>
        <div className="mt-8 space-y-4 text-sm leading-relaxed text-neutral-600">
          <p>
            Course fees, batch timings and certification details are confirmed
            at the time of admission and may change for future batches.
          </p>
          <p>
            Submitting an enquiry does not guarantee a seat. Admission is
            confirmed only after counselling and registration with the
            institute.
          </p>
          <p>
            The CITN student, teacher and admin portals are for authorised
            users only. Misuse of accounts may result in access being revoked.
          </p>
        </div>
      </section>
    </main>
  );
}
