// app/student/marks/page.tsx
"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";

export default function MarksPage() {
  const [marks, setMarks] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/student/my/marks", { credentials: "include" })
      .then(r => r.json())
      .then(setMarks);
  }, []);

  return (
    <Card className="rounded-3xl p-6">
      <h2 className="text-xl font-bold mb-4">Marks</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left border-b">
            <th>Course</th>
            <th>Exam</th>
            <th>%</th>
            <th>Grade</th>
          </tr>
        </thead>
        <tbody>
          {marks.map(m => (
            <tr key={m.MarksId} className="border-b">
              <td>{m.CourseName}</td>
              <td>{m.ExamName}</td>
              <td>{m.Percentage}%</td>
              <td>{m.Grade}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
