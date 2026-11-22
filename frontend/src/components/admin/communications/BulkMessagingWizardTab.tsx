"use client";

import { useState, useEffect } from "react";
import {
  Users,
  Filter,
  Eye,
  Clock,
  ShieldCheck,
  Send,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Calendar,
} from "lucide-react";
import { commFetch, formatCurrency, statusBadgeClass } from "./api";

interface BulkMessagingWizardTabProps {
  templates: any[];
  courses: any[];
  onCampaignCreated: (campaignId: number) => void;
}

export default function BulkMessagingWizardTab({
  templates,
  courses,
  onCampaignCreated,
}: BulkMessagingWizardTabProps) {
  const [campaignName, setCampaignName] = useState("Institute Academic Update");
  const [purposeCategory, setPurposeCategory] = useState("ACADEMIC");
  const [audienceFilter, setAudienceFilter] = useState("ALL_ACTIVE_STUDENTS");
  const [recipientMode, setRecipientMode] = useState("STUDENT");
  const [courseId, setCourseId] = useState<string>("");
  const [registrationYear, setRegistrationYear] = useState<string>("");
  const [excludedStudentIds, setExcludedStudentIds] = useState<number[]>([]);

  const [channelMode, setChannelMode] = useState("BOTH");

  const [whatsappBody, setWhatsappBody] = useState(
    "Dear {{studentName}},\n\nImportant announcement from {{instituteName}} regarding your course *{{courseName}}*.\n\nPlease check your student portal or contact {{adminContact}} for details."
  );
  const [smsBody, setSmsBody] = useState(
    "CITN Notice: Dear {{studentName}} ({{registrationNumber}}), important announcement for {{courseName}}. Contact {{adminContact}}."
  );

  const [scheduleMode, setScheduleMode] = useState<"IMMEDIATE" | "SCHEDULED" | "DRAFT">(
    "IMMEDIATE"
  );
  const [scheduledAt, setScheduledAt] = useState("");

  const [previewData, setPreviewData] = useState<any | null>(null);
  const [preflightData, setPreflightData] = useState<any | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showInspectorTab, setShowInspectorTab] = useState<"eligible" | "excluded">(
    "eligible"
  );

  const buildAudienceParams = () => ({
    audienceFilter,
    recipientMode,
    purposeCategory,
    courseId: courseId ? Number(courseId) : null,
    registrationYear: registrationYear || null,
    excludedStudentIds,
  });

  const runPreviewAndPreflight = async () => {
    setLoadingPreview(true);
    setErrorMsg(null);
    try {
      const audienceParams = buildAudienceParams();
      const [previewRes, preflightRes] = await Promise.all([
        commFetch("recipients/preview", {
          method: "POST",
          body: JSON.stringify({
            audienceParams,
            channelMode,
            whatsappMessageBody: whatsappBody,
            smsMessageBody: smsBody,
          }),
        }),
        commFetch("preflight", {
          method: "POST",
          body: JSON.stringify({
            channelMode,
            audienceParams,
            allowQueuedWithoutActiveWorker: true,
          }),
        }),
      ]);
      setPreviewData(previewRes);
      setPreflightData(preflightRes);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to evaluate audience preview");
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    runPreviewAndPreflight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleExcludeStudent = (studentId: number) => {
    setExcludedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleLoadTemplate = (idStr: string) => {
    const tpl = templates.find((t) => String(t.Id) === idStr);
    if (!tpl) return;
    if (tpl.Channel === "WHATSAPP" || tpl.Channel === "BOTH") setWhatsappBody(tpl.MessageContent);
    if (tpl.Channel === "SMS" || tpl.Channel === "BOTH") setSmsBody(tpl.MessageContent);
  };

  const handleLaunchCampaign = async () => {
    setErrorMsg(null);
    if (!campaignName.trim()) {
      setErrorMsg("Campaign name is required.");
      return;
    }
    if (scheduleMode === "SCHEDULED" && !scheduledAt) {
      setErrorMsg("Please choose a valid schedule date and time (IST).");
      return;
    }

    setLaunching(true);
    try {
      const res = await commFetch("campaigns", {
        method: "POST",
        body: JSON.stringify({
          campaignName: campaignName.trim(),
          campaignType: "BULK",
          purposeCategory,
          channelMode,
          audienceParams: buildAudienceParams(),
          whatsappMessageBody: whatsappBody,
          smsMessageBody: smsBody,
          scheduledAt: scheduleMode === "SCHEDULED" ? scheduledAt : null,
          saveAsDraft: scheduleMode === "DRAFT",
          skipLiveGatewayGate: true,
        }),
      });
      if (res.campaign?.Id) {
        onCampaignCreated(res.campaign.Id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Campaign creation blocked by preflight checks");
    } finally {
      setLaunching(false);
    }
  };

  const usesWhatsApp = channelMode !== "SMS";
  const usesSms = channelMode !== "WHATSAPP";

  const eligibleRecipients = (previewData?.recipients || []).filter(
    (r: any) => r.eligibilityStatus === "ELIGIBLE"
  );
  const excludedRecipients = (previewData?.recipients || []).filter(
    (r: any) => r.eligibilityStatus !== "ELIGIBLE"
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Bulk Messaging Control Center (9-Step Safe Dispatch Workflow)
            </h2>
            <p className="text-xs text-stone-500">
              Purpose → Audience Filters → Exclusion Inspector → Channel Strategy → Message Personalization → Sending Time Estimate → 10-Point Preflight → Launch
            </p>
          </div>
          <button
            type="button"
            onClick={runPreviewAndPreflight}
            disabled={loadingPreview}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            <Eye size={14} />
            {loadingPreview ? "Calculating Audience & ETA..." : "Refresh Preview & Preflight"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-7">
          <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
              <Filter size={16} className="text-amber-700" />
              Steps 1–2: Campaign Purpose &amp; Multi-Criteria Audience Filter
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Campaign Title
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
                  Consent / Purpose Category
                </label>
                <select
                  value={purposeCategory}
                  onChange={(e) => setPurposeCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="ACADEMIC">Academic / Exam / Attendance</option>
                  <option value="TRANSACTIONAL">Transactional Notice</option>
                  <option value="FEE_REMINDER">Fee Notice</option>
                  <option value="FESTIVAL">Festival / Institute Event</option>
                  <option value="PROMOTIONAL">Promotional Announcement</option>
                </select>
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
                  <option value="ALL_ACTIVE_STUDENTS">All Active Students (Recommended)</option>
                  <option value="FEE_PENDING_STUDENTS">Verified Fee-Pending Students</option>
                  <option value="NEW_ADMISSIONS">New Admissions</option>
                  <option value="UPCOMING_TESTS">Courses with Scheduled Exams</option>
                  <option value="ALL_STUDENTS">All Non-Withdrawn Students</option>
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
                  <option value="STUDENT">Students Only</option>
                  <option value="PARENT">Parents / Guardians Only</option>
                  <option value="BOTH">Both Students &amp; Parents (Deduplicated)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Filter by Course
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
                  Registration Year Filter (Optional)
                </label>
                <input
                  type="text"
                  value={registrationYear}
                  onChange={(e) => setRegistrationYear(e.target.value)}
                  placeholder="e.g., 2026"
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-stone-900">
                Steps 4–6: Channel Mode &amp; Personalized Message Copy
              </h3>
              <select
                onChange={(e) => handleLoadTemplate(e.target.value)}
                defaultValue=""
                className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs"
              >
                <option value="">Apply Saved Template...</option>
                {templates.map((t) => (
                  <option key={t.Id} value={t.Id}>
                    [{t.Channel}] {t.TemplateName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Channel Mode
                </label>
                <select
                  value={channelMode}
                  onChange={(e) => setChannelMode(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="BOTH">Both WhatsApp &amp; SMS (Parallel Pacing)</option>
                  <option value="WHATSAPP">WhatsApp Only</option>
                  <option value="SMS">SMS Only</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Dispatch Mode (Step 8)
                </label>
                <select
                  value={scheduleMode}
                  onChange={(e) => setScheduleMode(e.target.value as any)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="IMMEDIATE">Queue &amp; Start Immediately</option>
                  <option value="SCHEDULED">Schedule for Future Date/Time (IST)</option>
                  <option value="DRAFT">Save Campaign as Draft</option>
                </select>
              </div>
            </div>

            {scheduleMode === "SCHEDULED" && (
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                  <Calendar size={13} /> Scheduled Date &amp; Time (Asia/Kolkata)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                />
              </div>
            )}

            {usesWhatsApp && (
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  WhatsApp Body (OpenWA)
                </label>
                <textarea
                  rows={4}
                  value={whatsappBody}
                  onChange={(e) => setWhatsappBody(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-sm"
                />
              </div>
            )}

            {usesSms && (
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  SMS Body (TextBee Concise Copy)
                </label>
                <textarea
                  rows={3}
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 p-3 text-sm"
                />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6 xl:col-span-5">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
              <Clock size={16} className="text-amber-700" />
              Step 7A: Sending Time &amp; Pacing Estimate
            </h3>

            {previewData?.timeEstimate ? (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-center">
                  <div>
                    <p className="text-[11px] text-stone-500">WhatsApp Jobs</p>
                    <p className="text-lg font-bold text-stone-900">
                      {previewData.summary?.whatsappEligibleJobs || 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-stone-500">SMS Jobs</p>
                    <p className="text-lg font-bold text-stone-900">
                      {previewData.summary?.smsEligibleJobs || 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-stone-500">Est. Duration</p>
                    <p className="text-sm font-bold text-amber-800">
                      {previewData.timeEstimate.formattedTotalDuration || "0s"}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-stone-500">
                Click &ldquo;Refresh Preview &amp; Preflight&rdquo; to calculate exact duration.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <ShieldCheck size={16} className="text-emerald-700" />
                Step 7B: 10-Point Preflight Safety Check
              </h3>
              {preflightData && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    preflightData.ready
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {preflightData.ready ? "READY" : "CHECK WARNINGS"}
                </span>
              )}
            </div>

            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
              {(preflightData?.steps || []).map((chk: any) => (
                <div
                  key={chk.step}
                  className="flex items-start justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-start gap-2">
                    {chk.passed ? (
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                    ) : chk.warning ? (
                      <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" />
                    ) : (
                      <XCircle size={14} className="mt-0.5 shrink-0 text-red-600" />
                    )}
                    <div>
                      <p className="font-semibold text-stone-800">
                        {chk.step}. {chk.name}
                      </p>
                      <p className="text-[11px] text-stone-500">{chk.detail}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${statusBadgeClass(
                      chk.passed ? "PASS" : chk.warning ? "WARN" : "BLOCK"
                    )}`}
                  >
                    {chk.passed ? "PASS" : chk.warning ? "WARN" : "BLOCK"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <Users size={16} className="text-blue-700" />
                Step 3: Recipient &amp; Exclusion Inspector
              </h3>
              <div className="flex gap-1 rounded-lg bg-stone-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setShowInspectorTab("eligible")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    showInspectorTab === "eligible"
                      ? "bg-white text-stone-900 shadow-sm"
                      : "text-stone-600"
                  }`}
                >
                  Eligible ({eligibleRecipients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowInspectorTab("excluded")}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    showInspectorTab === "excluded"
                      ? "bg-white text-stone-900 shadow-sm"
                      : "text-stone-600"
                  }`}
                >
                  Excluded ({excludedRecipients.length})
                </button>
              </div>
            </div>

            <div className="mt-3 max-h-56 divide-y divide-stone-100 overflow-y-auto text-xs">
              {showInspectorTab === "eligible" ? (
                eligibleRecipients.length === 0 ? (
                  <p className="py-4 text-center text-stone-400">
                    No eligible jobs match current filters.
                  </p>
                ) : (
                  eligibleRecipients.map((item: any, idx: number) => (
                    <div
                      key={`${item.studentId}-${item.phoneNumber}-${idx}`}
                      className="flex items-center justify-between py-2"
                    >
                      <div>
                        <p className="font-semibold text-stone-800">
                          {item.recipientName}{" "}
                          <span className="font-mono text-[10px] text-stone-400">
                            ({item.registrationNumber})
                          </span>
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {item.recipientType} • {(item.selectedChannels || []).join("+")} •{" "}
                          {item.phoneNumber} • Due: {formatCurrency(item.pendingAmount)}
                        </p>
                      </div>
                      {item.studentId && (
                        <button
                          type="button"
                          onClick={() => toggleExcludeStudent(item.studentId)}
                          className="rounded border border-stone-200 px-2 py-0.5 text-[10px] text-stone-600 hover:bg-red-50 hover:text-red-700"
                        >
                          Exclude
                        </button>
                      )}
                    </div>
                  ))
                )
              ) : excludedRecipients.length === 0 ? (
                <p className="py-4 text-center text-stone-400">
                  No excluded recipients.
                </p>
              ) : (
                excludedRecipients.map((ex: any, idx: number) => (
                  <div key={idx} className="py-2">
                    <p className="font-semibold text-stone-800">
                      {ex.recipientName || `Student #${ex.studentId}`}
                    </p>
                    <p className="text-[11px] text-red-600">{ex.exclusionReason}</p>
                  </div>
                ))
              )}
            </div>

            {excludedStudentIds.length > 0 && (
              <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-2 text-[11px] text-amber-800">
                <span>{excludedStudentIds.length} student(s) manually excluded</span>
                <button
                  type="button"
                  onClick={() => setExcludedStudentIds([])}
                  className="underline"
                >
                  Restore all
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleLaunchCampaign}
            disabled={launching}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send size={16} />
            {launching
              ? "Creating & Locking Campaign Jobs..."
              : scheduleMode === "DRAFT"
              ? "Save Bulk Campaign as Draft"
              : scheduleMode === "SCHEDULED"
              ? "Schedule Bulk Campaign"
              : "Confirm Preflight & Queue Bulk Campaign"}
          </button>
        </div>
      </div>
    </div>
  );
}
