"use client";

import { useState } from "react";
import { Sparkles, Calendar, Send, CheckCircle2, AlertCircle } from "lucide-react";
import { commFetch } from "./api";

interface FestivalEventCampaignTabProps {
  templates: any[];
  courses: any[];
  onCampaignCreated: (campaignId: number) => void;
}

const OCCASION_PRESETS = [
  {
    id: "FESTIVAL",
    label: "Festival Greeting (Diwali, Holi, Eid, New Year)",
    campaignType: "FESTIVAL",
    purposeCategory: "FESTIVAL",
    defaultTitle: "Diwali Greetings from CITN",
    whatsapp:
      "✨ *Warm Festival Greetings from {{instituteName}}!* ✨\n\nDear {{studentName}} & Family,\nWishing you joy, prosperity, and continued learning.\n\n— Team CITN ({{adminContact}})",
    sms:
      "Warm Festival wishes to you and your family from {{instituteName}}, {{studentName}}! - Team CITN",
  },
  {
    id: "HOLIDAY",
    label: "Institute Holiday Notice",
    campaignType: "HOLIDAY_NOTICE",
    purposeCategory: "ACADEMIC",
    defaultTitle: "Institute Holiday Notice",
    whatsapp:
      "📢 *Holiday Notice — {{instituteName}}*\n\nDear {{studentName}},\nPlease note that the institute will remain closed on the announced holiday. Regular classes resume the next working day.\n\nHelpdesk: {{adminContact}}",
    sms:
      "CITN Holiday Notice: Dear {{studentName}}, institute will remain closed on the announced holiday. Regular classes resume next working day.",
  },
  {
    id: "EXAM",
    label: "Exam / Result / Certificate Ready Notice",
    campaignType: "EXAM_NOTICE",
    purposeCategory: "ACADEMIC",
    defaultTitle: "Examination Schedule Notice",
    whatsapp:
      "🎓 *Academic Update — {{instituteName}}*\n\nDear {{studentName}} ({{registrationNumber}}),\nAn assessment/academic update for course *{{courseName}}* has been scheduled.\n\nPlease carry your CITN ID card. Queries: {{adminContact}}",
    sms:
      "CITN Exam Notice: Dear {{studentName}}, important assessment update for {{courseName}}. Help: {{adminContact}}",
  },
  {
    id: "EVENT",
    label: "Workshop / Seminar / New Batch Launch",
    campaignType: "EVENT",
    purposeCategory: "FESTIVAL",
    defaultTitle: "CITN Special Career Workshop",
    whatsapp:
      "🚀 *Special Event — {{instituteName}}*\n\nHello {{studentName}},\nYou are cordially invited to our upcoming workshop at CITN.\n\nRegister at reception or contact {{adminContact}}.",
    sms:
      "CITN Invite: Join our upcoming skill workshop at {{instituteName}}, {{studentName}}. Details: {{adminContact}}",
  },
];

export default function FestivalEventCampaignTab({
  courses,
  onCampaignCreated,
}: FestivalEventCampaignTabProps) {
  const [selectedPreset, setSelectedPreset] = useState(OCCASION_PRESETS[0]);
  const [campaignName, setCampaignName] = useState(OCCASION_PRESETS[0].defaultTitle);
  const [audienceFilter, setAudienceFilter] = useState("ALL_ACTIVE_STUDENTS");
  const [recipientMode, setRecipientMode] = useState("BOTH");
  const [channelMode, setChannelMode] = useState("BOTH");
  const [courseId, setCourseId] = useState("");
  const [scheduleMode, setScheduleMode] = useState<"IMMEDIATE" | "SCHEDULED" | "DRAFT">(
    "IMMEDIATE"
  );
  const [scheduledAt, setScheduledAt] = useState("");

  const [whatsappBody, setWhatsappBody] = useState(OCCASION_PRESETS[0].whatsapp);
  const [smsBody, setSmsBody] = useState(OCCASION_PRESETS[0].sms);

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const applyPreset = (preset: (typeof OCCASION_PRESETS)[0]) => {
    setSelectedPreset(preset);
    setCampaignName(preset.defaultTitle);
    setWhatsappBody(preset.whatsapp);
    setSmsBody(preset.sms);
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSubmitting(true);

    try {
      const res = await commFetch("campaigns", {
        method: "POST",
        body: JSON.stringify({
          campaignName: campaignName.trim(),
          campaignType: selectedPreset.campaignType,
          purposeCategory: selectedPreset.purposeCategory,
          channelMode,
          audienceParams: {
            audienceFilter,
            recipientMode,
            purposeCategory: selectedPreset.purposeCategory,
            courseId: courseId ? Number(courseId) : null,
          },
          whatsappMessageBody: whatsappBody,
          smsMessageBody: smsBody,
          scheduledAt: scheduleMode === "SCHEDULED" ? scheduledAt : null,
          saveAsDraft: scheduleMode === "DRAFT",
          skipLiveGatewayGate: true,
        }),
      });

      setStatusMsg({
        type: "success",
        text: `Campaign #${res.campaign?.Id} created (${res.queuedJobs || 0} personalized messages queued).`,
      });
      if (res.campaign?.Id) {
        onCampaignCreated(res.campaign.Id);
      }
    } catch (err: any) {
      setStatusMsg({
        type: "error",
        text: err?.message || "Failed to launch occasion campaign",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleLaunch} className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {OCCASION_PRESETS.map((p) => {
          const active = selectedPreset.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-amber-600 bg-amber-50/70 shadow-sm"
                  : "border-stone-200 bg-white hover:border-stone-300"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
                <Sparkles size={13} />
                {p.id}
              </div>
              <p className="mt-1.5 text-sm font-semibold text-stone-900">
                {p.label}
              </p>
            </button>
          );
        })}
      </div>

      <div className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Campaign Name
            </label>
            <input
              type="text"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Audience Segment
            </label>
            <select
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL_ACTIVE_STUDENTS">Active Students Only</option>
              <option value="ALL_STUDENTS">All Non-Withdrawn Students</option>
              <option value="NEW_ADMISSIONS">Newly Admitted Batch</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Filter by Course (Optional)
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Courses</option>
              {courses.map((c: any) => (
                <option key={c.CourseId} value={c.CourseId}>
                  {c.CourseName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Target Contact Role
            </label>
            <select
              value={recipientMode}
              onChange={(e) => setRecipientMode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="BOTH">Students &amp; Parents (Deduplicated)</option>
              <option value="STUDENT">Students Only</option>
              <option value="PARENT">Parents Only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Channel Selection
            </label>
            <select
              value={channelMode}
              onChange={(e) => setChannelMode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="BOTH">Both WhatsApp &amp; SMS</option>
              <option value="WHATSAPP">WhatsApp Only</option>
              <option value="SMS">SMS Only</option>
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
              <Calendar size={13} /> Schedule Mode (Asia/Kolkata)
            </label>
            <select
              value={scheduleMode}
              onChange={(e) => setScheduleMode(e.target.value as any)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="IMMEDIATE">Queue &amp; Send Immediately</option>
              <option value="SCHEDULED">Schedule Future Date &amp; Time (IST)</option>
              <option value="DRAFT">Save as Draft</option>
            </select>
          </div>
        </div>

        {scheduleMode === "SCHEDULED" && (
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Scheduled IST Timestamp
            </label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="mt-1 max-w-xs rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {channelMode !== "SMS" && (
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                WhatsApp Rich Greeting / Notice
              </label>
              <textarea
                rows={5}
                value={whatsappBody}
                onChange={(e) => setWhatsappBody(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-sm"
              />
            </div>
          )}
          {channelMode !== "WHATSAPP" && (
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Concise SMS Greeting / Notice
              </label>
              <textarea
                rows={5}
                value={smsBody}
                onChange={(e) => setSmsBody(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-sm"
              />
            </div>
          )}
        </div>

        {statusMsg && (
          <div
            className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
              statusMsg.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {statusMsg.type === "success" ? (
              <CheckCircle2 size={15} />
            ) : (
              <AlertCircle size={15} />
            )}
            {statusMsg.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
          >
            <Send size={15} />
            {submitting
              ? "Queueing Campaign..."
              : scheduleMode === "DRAFT"
              ? "Save Occasion Draft"
              : scheduleMode === "SCHEDULED"
              ? "Schedule Occasion Campaign"
              : "Queue Occasion Campaign"}
          </button>
        </div>
      </div>
    </form>
  );
}
