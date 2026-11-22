"use client";

import { useState, useEffect } from "react";
import {
  Search,
  Send,
  User,
  Phone,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { commFetch } from "./api";

interface IndividualMessagingTabProps {
  templates: any[];
  onQueued: (campaignId: number) => void;
}

const QUICK_VARIABLES = [
  "{{studentName}}",
  "{{registrationNumber}}",
  "{{courseName}}",
  "{{pendingAmount}}",
  "{{instituteName}}",
  "{{adminContact}}",
];

export default function IndividualMessagingTab({
  templates,
  onQueued,
}: IndividualMessagingTabProps) {
  const [targetMode, setTargetMode] = useState<"student" | "custom">("student");
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);

  const [recipientMode, setRecipientMode] = useState<"STUDENT" | "PARENT" | "BOTH">("STUDENT");
  const [channelMode, setChannelMode] = useState<"BOTH" | "WHATSAPP" | "SMS">("BOTH");
  const [purposeCategory, setPurposeCategory] = useState("TRANSACTIONAL");

  const [customName, setCustomName] = useState("");
  const [customPhone, setCustomPhone] = useState("");

  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [whatsappBody, setWhatsappBody] = useState(
    "Hello {{studentName}},\n\nGreetings from {{instituteName}}. Please note an important update regarding your course {{courseName}}.\n\nFor assistance, call {{adminContact}}."
  );
  const [smsBody, setSmsBody] = useState(
    "CITN Notice: Dear {{studentName}} ({{registrationNumber}}), important update regarding {{courseName}}. Help: {{adminContact}}"
  );
  const [smsAnalysis, setSmsAnalysis] = useState<any>(null);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!smsBody.trim()) {
        setSmsAnalysis(null);
        return;
      }
      try {
        const res = await commFetch("sms/analyze", {
          method: "POST",
          body: JSON.stringify({ text: smsBody }),
        });
        setSmsAnalysis(res?.segments || null);
      } catch {
        // ignore transient analyze failure
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [smsBody]);

  useEffect(() => {
    if (targetMode !== "student" || searchQuery.trim().length < 1) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await commFetch(
          `recipients/search?search=${encodeURIComponent(searchQuery.trim())}`
        );
        setSearchResults(res.students || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, targetMode]);

  const handleTemplateSelect = (idStr: string) => {
    setSelectedTemplateId(idStr);
    const tpl = templates.find((t) => String(t.Id) === idStr);
    if (!tpl) return;
    if (tpl.Channel === "WHATSAPP" || tpl.Channel === "BOTH") {
      setWhatsappBody(tpl.MessageContent);
    }
    if (tpl.Channel === "SMS" || tpl.Channel === "BOTH") {
      setSmsBody(tpl.MessageContent);
    }
  };

  const insertPlaceholder = (variable: string) => {
    setWhatsappBody((prev) => `${prev} ${variable}`);
    setSmsBody((prev) => `${prev} ${variable}`);
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (targetMode === "student" && !selectedStudent) {
      setFeedback({ type: "error", text: "Please search and select a student first." });
      return;
    }
    if (targetMode === "custom" && !customPhone.trim()) {
      setFeedback({
        type: "error",
        text: "Please enter a valid 10-digit Indian or E.164 mobile number.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        title:
          targetMode === "student"
            ? `Direct Message — ${selectedStudent.StudentFirstName}`
            : `Direct Message — ${customName || customPhone}`,
        channelMode,
        recipientMode,
        purposeCategory,
        whatsappMessageBody: whatsappBody,
        smsMessageBody: smsBody,
        skipLiveGatewayGate: true,
      };
      if (targetMode === "student") {
        payload.studentIds = [selectedStudent.StudentId];
      } else {
        payload.manualNumbers = [
          {
            name: customName || "Custom Recipient",
            phone: customPhone.trim(),
          },
        ];
      }

      const res = await commFetch("individual/send", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setFeedback({
        type: "success",
        text: `Queued ${res.queuedJobs || 0} notification job(s) safely under Campaign #${res.campaign?.Id}.`,
      });
      if (res.campaign?.Id) {
        onQueued(res.campaign.Id);
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "Failed to queue individual message",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const usesWhatsApp = channelMode !== "SMS";
  const usesSms = channelMode !== "WHATSAPP";

  return (
    <form onSubmit={handleDispatch} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-stone-900">
            1. Select Recipient
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Send to a registered CITN student/guardian or a verified custom phone number
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => setTargetMode("student")}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                targetMode === "student"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              Existing Student / Parent
            </button>
            <button
              type="button"
              onClick={() => setTargetMode("custom")}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                targetMode === "custom"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              Custom Mobile Number
            </button>
          </div>

          {targetMode === "student" ? (
            <div className="mt-4 space-y-3">
              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-3 text-stone-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, CITN reg no, or phone..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pl-9 pr-3 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
                />
              </div>

              {searching && (
                <p className="text-xs text-stone-400">Searching students...</p>
              )}

              {searchResults.length > 0 && (
                <div className="max-h-56 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200 bg-white">
                  {searchResults.map((st) => (
                    <button
                      type="button"
                      key={st.StudentId}
                      onClick={() => {
                        setSelectedStudent(st);
                        setSearchResults([]);
                        setSearchQuery("");
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs hover:bg-amber-50/50"
                    >
                      <div>
                        <p className="font-semibold text-stone-900">
                          {st.StudentFirstName} {st.StudentLastName || ""}{" "}
                          <span className="font-mono text-[11px] text-amber-800">
                            ({st.RegistrationNumber})
                          </span>
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {st.CourseNames || "Unassigned"} • Student: {st.ContactNo || "N/A"} • Father:{" "}
                          {st.FathersMobileNo || "N/A"}
                        </p>
                      </div>
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">
                        Select
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {selectedStudent && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <User size={16} className="text-amber-800" />
                      <div>
                        <p className="font-semibold text-stone-900">
                          {selectedStudent.StudentFirstName} {selectedStudent.StudentLastName || ""}
                        </p>
                        <p className="font-mono text-[11px] text-amber-800">
                          {selectedStudent.RegistrationNumber}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedStudent(null)}
                      className="text-[11px] text-stone-500 hover:text-red-600"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-amber-200/70 pt-2 text-[11px] text-stone-700">
                    <div>Student Phone: {selectedStudent.ContactNo || "Missing"}</div>
                    <div>Parent Phone: {selectedStudent.FathersMobileNo || selectedStudent.MothersMobileNo || "Missing"}</div>
                    <div className="col-span-2">Course: {selectedStudent.CourseNames || "—"}</div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Target Contact Role
                </label>
                <select
                  value={recipientMode}
                  onChange={(e) => setRecipientMode(e.target.value as any)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="STUDENT">Student Only</option>
                  <option value="PARENT">Parent / Guardian Only</option>
                  <option value="BOTH">Both Student &amp; Parent</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Recipient Name
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., Rakesh Sharma"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Mobile Number (+91 or 10-digit Indian mobile)
                </label>
                <div className="relative mt-1">
                  <Phone
                    size={15}
                    className="pointer-events-none absolute left-3 top-2.5 text-stone-400"
                  />
                  <input
                    type="tel"
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                    placeholder="9876543210 or +919876543210"
                    className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-stone-900">
            2. Delivery Strategy &amp; Consent Category
          </h2>
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Channel Selection
            </label>
            <select
              value={channelMode}
              onChange={(e) => setChannelMode(e.target.value as any)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="BOTH">Send via Both WhatsApp &amp; SMS</option>
              <option value="WHATSAPP">WhatsApp Only (Automatic SMS Fallback if Allowed)</option>
              <option value="SMS">SMS Only (TextBee Android)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Message Category (Consent &amp; Fallback Matrix)
            </label>
            <select
              value={purposeCategory}
              onChange={(e) => setPurposeCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="TRANSACTIONAL">Transactional / Direct Update</option>
              <option value="ACADEMIC">Academic / Attendance / Exam Notice</option>
              <option value="FEE_REMINDER">Fee Notice / Reminder</option>
              <option value="FESTIVAL">Festival / Event Greeting</option>
              <option value="PROMOTIONAL">Promotional / New Course Offer</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-6 lg:col-span-7">
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                3. Compose Channel-Specific Messages
              </h2>
              <p className="text-xs text-stone-500">
                Personalize with CITN dynamic placeholders and inspect SMS segment usage
              </p>
            </div>
            <select
              value={selectedTemplateId}
              onChange={(e) => handleTemplateSelect(e.target.value)}
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-700"
            >
              <option value="">Load from Saved Template...</option>
              {templates.map((t) => (
                <option key={t.Id} value={t.Id}>
                  [{t.Channel}] {t.TemplateName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_VARIABLES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => insertPlaceholder(v)}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 font-mono text-[11px] text-stone-700 hover:border-amber-300 hover:bg-amber-50"
              >
                <Sparkles size={10} className="text-amber-700" />
                {v}
              </button>
            ))}
          </div>

          {usesWhatsApp && (
            <div>
              <label className="flex items-center justify-between text-xs font-semibold text-stone-700">
                <span>WhatsApp Message Body (OpenWA Rich Text)</span>
                <span className="text-[11px] font-normal text-stone-400">
                  {whatsappBody.length} chars
                </span>
              </label>
              <textarea
                rows={5}
                value={whatsappBody}
                onChange={(e) => setWhatsappBody(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          )}

          {usesSms && (
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
                <span>SMS Message Body (TextBee SIM Concise Copy)</span>
                {smsAnalysis && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      smsAnalysis.segments > 2
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {smsAnalysis.encoding} • {smsAnalysis.charCount} chars •{" "}
                    {smsAnalysis.segments} segment(s)
                  </span>
                )}
              </div>
              <textarea
                rows={3}
                value={smsBody}
                onChange={(e) => setSmsBody(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          )}

          {feedback && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              ) : (
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex justify-end border-t border-stone-100 pt-4">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-stone-800 disabled:opacity-50"
            >
              <Send size={15} />
              {submitting ? "Validating & Queueing..." : "Queue Individual Dispatch"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
