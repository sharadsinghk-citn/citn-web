// app/student/fees/page.tsx
"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { THEME } from "@/lib/theme";

export default function FeesPage() {
  const [summary, setSummary] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

useEffect(() => {
  // JWT-identified "me" endpoints (same controllers as /api/fees/*/:id).
  // Previously these URLs had a hardcoded student id of 1, so every
  // student saw student #1's fees.
  fetch("/api/students/fees/summary/me", { credentials: "include" })
    .then(r => r.json())
    .then(setSummary);

  fetch("/api/students/fees/installments/me", { credentials: "include" })
    .then(r => r.json())
    .then(d => setHistory(d.installments ?? []));
}, []);


  if (!summary) return null;

  return (
    <div className="space-y-8">
      <Card className="p-6 rounded-3xl">
        <h3 className="font-bold mb-2">Fee Summary</h3>
        <p>Total Fee: ₹{summary.TotalFee}</p>
        <p>Paid: ₹{summary.TotalPaid}</p>
        <p style={{ color: THEME }}>Pending: ₹{summary.PendingFee}</p>
      </Card>

      <Card className="p-6 rounded-3xl">
        <h3 className="font-bold mb-4">Installment History</h3>
        {history.map(h => (
          <div key={h.InstallmentNo} className="flex justify-between border-b py-2">
            <span>{h.CourseName}</span>
            <span>₹{h.CourseFees}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}
