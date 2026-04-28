"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "react-toastify";
import { X, Save, Upload, User, FileText, Trash2, Camera, ImageIcon } from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────
interface StudentProfile {
  StudentId: number;
  StudInitialCodeId: number;
  RegistrationNumber: string;
  StudentFirstName: string;
  StudentLastName: string;
  Gender: string;
  Dob: string;
  DateOfJoining: string;
  Religion: string;
  Caste: string;
  FathersName: string;
  FathersMobileNo: string;
  MothersName: string;
  MothersMobileNo: string;
  BranchName: string;
  Address: string;
  City: string;
  State: string;
  Country: string;
  Pincode: string;
  ContactNo: string;
  EmailId: string;
  HighestQualification: string;
  QualificationYear: number;
  Percentage: string;
  RegistratoinFee: number;
  ProfileImage: string | null;
  DocumentImage: string | null;
  ReferenceBy: string;
  Status: number;
  Active: boolean;
  CurrentCourses?: any[];
}

interface StudentInitialCode {
  StudInitialCodeId: number;
  StudInitialCode: string;
}

interface Course {
  Active: number;
  CourseId: number;
  CourseName: string;
}

interface UpdateStudentPopupProps {
  student: StudentProfile;
  onClose: () => void;
  onSuccess: () => void;
}

// ─── Crop Constants ───────────────────────────────────────────────────────────
const HANDLE_SIZE = 14;
const MIN_CROP = 50;

const HANDLES = [
  { id: "tl", cx: 0,   cy: 0   },
  { id: "tc", cx: 0.5, cy: 0   },
  { id: "tr", cx: 1,   cy: 0   },
  { id: "ml", cx: 0,   cy: 0.5 },
  { id: "mr", cx: 1,   cy: 0.5 },
  { id: "bl", cx: 0,   cy: 1   },
  { id: "bc", cx: 0.5, cy: 1   },
  { id: "br", cx: 1,   cy: 1   },
];

const cursorForHandle: Record<string, string> = {
  tl: "nw-resize", tc: "n-resize",  tr: "ne-resize",
  ml: "w-resize",                    mr: "e-resize",
  bl: "sw-resize", bc: "s-resize",  br: "se-resize",
};

type CropBox = { x: number; y: number; w: number; h: number };

// ─── Crop Helper ──────────────────────────────────────────────────────────────
async function cropImageToFile(
  imgEl: HTMLImageElement,
  box: CropBox,
  scale: number
): Promise<File> {
  const canvas = document.createElement("canvas");
  const nw = box.w / scale;
  const nh = box.h / scale;
  canvas.width = Math.round(nw);
  canvas.height = Math.round(nh);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(imgEl, box.x / scale, box.y / scale, nw, nh, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(new File([blob!], "profile.jpeg", { type: "image/jpeg" })),
      "image/jpeg",
      0.92
    );
  });
}

// ─── ImageCropper Component ───────────────────────────────────────────────────
function ImageCropperModal({
  imageSrc,
  onCropDone,
  onCancel,
}: {
  imageSrc: string;
  onCropDone: (file: File, previewUrl: string) => void;
  onCancel: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [displaySize, setDisplaySize] = useState({ w: 0, h: 0 });
  const [scale, setScale] = useState(1);
  const [cropBox, setCropBox] = useState<CropBox | null>(null);
  const dragState = useRef<{
    type: string;
    startX: number;
    startY: number;
    startBox: CropBox;
  } | null>(null);

  const onImgLoad = useCallback(() => {
    const img = imgRef.current!;
    const container = containerRef.current!;
    const s = Math.min(
      container.clientWidth / img.naturalWidth,
      container.clientHeight / img.naturalHeight,
      1
    );
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    setScale(s);
    setDisplaySize({ w: dw, h: dh });
    const side = Math.min(dw, dh) * 0.82;
    setCropBox({ x: (dw - side) / 2, y: (dh - side) / 2, w: side, h: side });
    setImgLoaded(true);
  }, []);

  const getPos = useCallback((e: PointerEvent | React.PointerEvent) => {
    const rect = imgRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const onHandleDown = useCallback(
    (e: React.PointerEvent, id: string) => {
      e.stopPropagation();
      e.preventDefault();
      const pos = getPos(e);
      dragState.current = { type: id, startX: pos.x, startY: pos.y, startBox: { ...cropBox! } };
    },
    [cropBox, getPos]
  );

  const onOverlayDown = useCallback(
    (e: React.PointerEvent) => {
      if (!cropBox) return;
      const pos = getPos(e);
      if (
        pos.x >= cropBox.x && pos.x <= cropBox.x + cropBox.w &&
        pos.y >= cropBox.y && pos.y <= cropBox.y + cropBox.h
      ) {
        dragState.current = { type: "move", startX: pos.x, startY: pos.y, startBox: { ...cropBox } };
      }
    },
    [cropBox, getPos]
  );

  const constrain = useCallback((box: CropBox, dw: number, dh: number): CropBox => {
    let { x, y, w, h } = box;
    if (w < MIN_CROP) w = MIN_CROP;
    if (h < MIN_CROP) h = MIN_CROP;
    if (x < 0) x = 0;
    if (y < 0) y = 0;
    if (x + w > dw) { w = dw - x; if (w < MIN_CROP) { x = dw - MIN_CROP; w = MIN_CROP; } }
    if (y + h > dh) { h = dh - y; if (h < MIN_CROP) { y = dh - MIN_CROP; h = MIN_CROP; } }
    return { x, y, w, h };
  }, []);

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!dragState.current || !cropBox) return;
      e.preventDefault();
      const pos = getPos(e);
      const dx = pos.x - dragState.current.startX;
      const dy = pos.y - dragState.current.startY;
      const sb = dragState.current.startBox;
      const { w: dw, h: dh } = displaySize;
      let nb = { ...sb };
      const id = dragState.current.type;

      if (id === "move") {
        nb.x = sb.x + dx;
        nb.y = sb.y + dy;
      } else {
        if (id.includes("l")) { nb.x = sb.x + dx; nb.w = sb.w - dx; }
        if (id.includes("r")) { nb.w = sb.w + dx; }
        if (id.includes("t")) { nb.y = sb.y + dy; nb.h = sb.h - dy; }
        if (id.includes("b")) { nb.h = sb.h + dy; }
        // Keep square on corners
        if (!["tc", "bc", "ml", "mr"].includes(id)) {
          if (id.includes("l") || id.includes("r")) {
            nb.h = nb.w;
            if (id.includes("t")) nb.y = sb.y + sb.h - nb.h;
          } else {
            nb.w = nb.h;
            if (id.includes("l")) nb.x = sb.x + sb.w - nb.w;
          }
        }
      }
      setCropBox(constrain(nb, dw, dh));
    },
    [cropBox, displaySize, getPos, constrain]
  );

  const onPointerUp = useCallback(() => { dragState.current = null; }, []);

  useEffect(() => {
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  const handleSave = async () => {
    if (!cropBox || !imgRef.current) return;
    const file = await cropImageToFile(imgRef.current, cropBox, scale);
    onCropDone(file, URL.createObjectURL(file));
  };

  const imgOffset = {
    left: `calc(50% - ${displaySize.w / 2}px)`,
    top: `calc(50% - ${displaySize.h / 2}px)`,
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3">
      <div
        className="bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ width: "min(640px, 96vw)", maxHeight: "94vh" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Crop Profile Photo</h2>
            <p className="text-xs text-gray-400 mt-0.5">Drag the handles or box to adjust</p>
          </div>
          <button onClick={onCancel} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition">
            <X size={18} />
          </button>
        </div>

        {/* Canvas */}
        <div className="flex-1 flex items-center justify-center bg-[#181818]" style={{ minHeight: 0, height: "400px" }}>
          <div ref={containerRef} className="relative flex items-center justify-center" style={{ width: "100%", height: "100%" }}>
            <img
              ref={imgRef}
              src={imageSrc}
              alt="crop-source"
              onLoad={onImgLoad}
              draggable={false}
              style={{
                display: "block",
                width: imgLoaded ? displaySize.w : "auto",
                height: imgLoaded ? displaySize.h : "auto",
                maxWidth: "100%",
                maxHeight: "100%",
                userSelect: "none",
                pointerEvents: "none",
              }}
            />

            {imgLoaded && cropBox && (
              <div className="absolute inset-0 flex items-center justify-center" style={{ pointerEvents: "none" }}>
                <div
                  style={{ position: "absolute", ...imgOffset, width: displaySize.w, height: displaySize.h, pointerEvents: "auto" }}
                  onPointerDown={onOverlayDown}
                >
                  {/* Dark mask */}
                  <svg style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }} width={displaySize.w} height={displaySize.h}>
                    <rect x={0} y={0} width={displaySize.w} height={cropBox.y} fill="rgba(0,0,0,0.6)" />
                    <rect x={0} y={cropBox.y + cropBox.h} width={displaySize.w} height={displaySize.h - cropBox.y - cropBox.h} fill="rgba(0,0,0,0.6)" />
                    <rect x={0} y={cropBox.y} width={cropBox.x} height={cropBox.h} fill="rgba(0,0,0,0.6)" />
                    <rect x={cropBox.x + cropBox.w} y={cropBox.y} width={displaySize.w - cropBox.x - cropBox.w} height={cropBox.h} fill="rgba(0,0,0,0.6)" />
                    {/* Border */}
                    <rect x={cropBox.x} y={cropBox.y} width={cropBox.w} height={cropBox.h} fill="none" stroke="white" strokeWidth="1.5" />
                    {/* Rule-of-thirds */}
                    {[1, 2].map(i => (
                      <line key={`v${i}`} x1={cropBox.x + (cropBox.w / 3) * i} y1={cropBox.y} x2={cropBox.x + (cropBox.w / 3) * i} y2={cropBox.y + cropBox.h} stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                    ))}
                    {[1, 2].map(i => (
                      <line key={`h${i}`} x1={cropBox.x} y1={cropBox.y + (cropBox.h / 3) * i} x2={cropBox.x + cropBox.w} y2={cropBox.y + (cropBox.h / 3) * i} stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                    ))}
                    {/* Corner L-brackets */}
                    {[
                      { x: cropBox.x, y: cropBox.y, dx: 1, dy: 1 },
                      { x: cropBox.x + cropBox.w, y: cropBox.y, dx: -1, dy: 1 },
                      { x: cropBox.x, y: cropBox.y + cropBox.h, dx: 1, dy: -1 },
                      { x: cropBox.x + cropBox.w, y: cropBox.y + cropBox.h, dx: -1, dy: -1 },
                    ].map((c, i) => (
                      <g key={i}>
                        <line x1={c.x} y1={c.y} x2={c.x + c.dx * 18} y2={c.y} stroke="white" strokeWidth="3" strokeLinecap="round" />
                        <line x1={c.x} y1={c.y} x2={c.x} y2={c.y + c.dy * 18} stroke="white" strokeWidth="3" strokeLinecap="round" />
                      </g>
                    ))}
                  </svg>

                  {/* 8 dot handles */}
                  {HANDLES.map(({ id, cx, cy }) => (
                    <div
                      key={id}
                      onPointerDown={(e) => onHandleDown(e, id)}
                      style={{
                        position: "absolute",
                        left: cropBox.x + cropBox.w * cx - HANDLE_SIZE / 2,
                        top: cropBox.y + cropBox.h * cy - HANDLE_SIZE / 2,
                        width: HANDLE_SIZE,
                        height: HANDLE_SIZE,
                        borderRadius: "50%",
                        background: "white",
                        border: "2px solid rgba(0,0,0,0.35)",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.55)",
                        cursor: cursorForHandle[id],
                        touchAction: "none",
                        zIndex: 10,
                      }}
                    />
                  ))}

                  {/* Move zone */}
                  <div style={{ position: "absolute", left: cropBox.x, top: cropBox.y, width: cropBox.w, height: cropBox.h, cursor: "move" }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-gray-100">
          <span className="text-xs text-gray-400">
            {cropBox ? `${Math.round(cropBox.w / scale)} × ${Math.round(cropBox.h / scale)} px` : "Loading…"}
          </span>
          <div className="flex gap-3">
            <button onClick={onCancel} className="px-5 py-2 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">
              Cancel
            </button>
            <button onClick={handleSave} disabled={!imgLoaded} className="px-6 py-2 text-sm rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-40 transition shadow-sm">
              Save Photo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function UpdateStudentPopup({ student, onClose, onSuccess }: UpdateStudentPopupProps) {
  const [loading, setLoading] = useState(false);
  const [profilePreview, setProfilePreview] = useState<string | null>(null);
  const [documentPreview, setDocumentPreview] = useState<string | null>(null);
  const [removeProfileImage, setRemoveProfileImage] = useState(false);
  const [removeDocumentImage, setRemoveDocumentImage] = useState(false);
  const [initialCodes, setInitialCodes] = useState<StudentInitialCode[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<number[]>([]);
  const [assignedCourses, setAssignedCourses] = useState<any[]>([]);
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [editingRegNo, setEditingRegNo] = useState(false);

  const profileFileRef = useRef<HTMLInputElement>(null);
  const profileCameraRef = useRef<HTMLInputElement>(null);
  const documentFileRef = useRef<HTMLInputElement>(null);

  const inputCls =
    "w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm";

  const [formData, setFormData] = useState({
    StudInitialCodeId: student.StudInitialCodeId?.toString() || "",
    RegistrationNumber: student.RegistrationNumber || "",
    StudentFirstName: student.StudentFirstName,
    StudentLastName: student.StudentLastName || "",
    Gender: student.Gender || "",
    Dob: student.Dob ? student.Dob.split("T")[0] : "",
DateOfJoining: (student.DateOfJoining || (student as any).CreatedOn)
  ? (student.DateOfJoining || (student as any).CreatedOn).split("T")[0]
  : "",
    Religion: student.Religion || "",
    Caste: student.Caste || "",
    FathersName: student.FathersName || "",
    FathersMobileNo: student.FathersMobileNo || "",
    MothersName: student.MothersName || "",
    MothersMobileNo: student.MothersMobileNo || "",
    BranchName: student.BranchName || "",
    Address: student.Address || "",
    City: student.City || "",
    State: student.State || "",
    Country: student.Country || "India",
    Pincode: student.Pincode || "",
    ContactNo: student.ContactNo || "",
    EmailId: student.EmailId || "",
    HighestQualification: student.HighestQualification || "",
    QualificationYear: student.QualificationYear?.toString() || "",
    Percentage: student.Percentage || "",
    RegistratoinFee: student.RegistratoinFee?.toString() || "0",
    ReferenceBy: student.ReferenceBy || "",
    Status: student.Status?.toString() || "1",
    Active: student.Active ? "1" : "0",
    ProfileImage: null as File | null,
    DocumentImage: null as File | null,
  });

  // Detect mobile
  useEffect(() => {
    setIsMobile(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    fetchInitialCodes();
    fetchCourses();

    if (student.ProfileImage) {
      setProfilePreview(`/api/admin/students/${student.StudentId}/photo`);
    }
    if (student.DocumentImage) {
      setDocumentPreview(`/api/admin/students/${student.StudentId}/documents`);
    }
  }, [student]);

  const fetchInitialCodes = async () => {
    try {
      const response = await fetch("/api/admin/table/StudentInitialCode");
      if (response.ok) {
        const data = await response.json();
        setInitialCodes(data);
      }
    } catch (error) {
      console.error("Error fetching initial codes:", error);
    }
  };

  const fetchCourses = async () => {
    try {
      const response = await fetch("/api/admin/courses");
      if (response.ok) {
        const data = await response.json();
        setCourses(data.filter((course: Course) => course.Active === 1));
      }
    } catch (error) {
      console.error("Error fetching courses:", error);
    }
  };

  // Open cropper for any image source
  const openCropper = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file for profile");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image size should be less than 10MB");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setImageToCrop(reader.result as string);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "profile" | "document"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (type === "profile") {
      openCropper(file);
    } else {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Document size should be less than 10MB");
        return;
      }
      setFormData((prev) => ({ ...prev, DocumentImage: file }));
      setRemoveDocumentImage(false);
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => setDocumentPreview(reader.result as string);
        reader.readAsDataURL(file);
      } else {
        setDocumentPreview("document");
      }
    }
    e.target.value = "";
  };

  const removeFile = (type: "profile" | "document") => {
    if (type === "profile") {
      if (profileFileRef.current) profileFileRef.current.value = "";
      if (profileCameraRef.current) profileCameraRef.current.value = "";
      setFormData((prev) => ({ ...prev, ProfileImage: null }));
      if (student.ProfileImage) setRemoveProfileImage(true);
      setProfilePreview(null);
      toast.info("Profile image will be removed on save");
    } else {
      if (documentFileRef.current) documentFileRef.current.value = "";
      setFormData((prev) => ({ ...prev, DocumentImage: null }));
      if (student.DocumentImage) setRemoveDocumentImage(true);
      setDocumentPreview(null);
      toast.info("Document will be removed on save");
    }
  };

  const clearNewUpload = (type: "profile" | "document") => {
    if (type === "profile" && formData.ProfileImage) {
      setFormData((prev) => ({ ...prev, ProfileImage: null }));
      setProfilePreview(
        student.ProfileImage ? `/api/admin/students/${student.StudentId}/photo` : null
      );
      if (profileFileRef.current) profileFileRef.current.value = "";
      if (profileCameraRef.current) profileCameraRef.current.value = "";
    } else if (type === "document" && formData.DocumentImage) {
      setFormData((prev) => ({ ...prev, DocumentImage: null }));
      setDocumentPreview(
        student.DocumentImage ? `/api/admin/students/${student.StudentId}/document` : null
      );
      if (documentFileRef.current) documentFileRef.current.value = "";
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const formDataToSend = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        if (key !== "ProfileImage" && key !== "DocumentImage" && value != null) {
          formDataToSend.append(key, value.toString());
        }
      });
      if (removeProfileImage) formDataToSend.append("removeProfileImage", "true");
      if (removeDocumentImage) formDataToSend.append("removeDocumentImage", "true");
      if (formData.ProfileImage) formDataToSend.append("profile", formData.ProfileImage);
      if (formData.DocumentImage) formDataToSend.append("document", formData.DocumentImage);

      await updateStudentCourses();

      const response = await fetch(`/api/student/update/${student.StudentId}`, {
        method: "PUT",
        body: formDataToSend,
      });
      const data = await response.json();

      if (response.ok) {
        toast.success("Student updated successfully");
        onSuccess();
        onClose();
      } else {
        toast.error(`Error: ${data.message || "Failed to update student"}`);
      }
    } catch (error) {
      console.error("Error updating student:", error);
      toast.error("Failed to update student. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const updateStudentCourses = async () => {
    try {
      const coursesToRemove = assignedCourses
        .filter((c) => !selectedCourses.includes(c.CourseId))
        .map((c) => c.CourseId);
      const coursesToAdd = selectedCourses.filter(
        (id) => !assignedCourses.some((c) => c.CourseId === id)
      );
      for (const courseId of coursesToRemove) {
        await fetch(`/api/admin/table/LinkStudentCourse`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ StudentId: student.StudentId, CourseId: courseId }),
        });
      }
      for (const courseId of coursesToAdd) {
        await fetch("/api/admin/student/assign-course", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: student.StudentId, courseId }),
        });
      }
    } catch (error) {
      console.error("Error updating courses:", error);
      throw error;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">

        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Update Student Profile</h2>
            <p className="text-sm text-gray-500">Edit student details and course assignments</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">

          {/* ── Registration Number (editable) ──────────────────────── */}
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-amber-800">
                Registration Number
              </label>
              <button
                type="button"
                onClick={() => setEditingRegNo((v) => !v)}
                className={`text-xs px-3 py-1 rounded-full font-medium transition ${
                  editingRegNo
                    ? "bg-amber-600 text-white hover:bg-amber-700"
                    : "bg-white border border-amber-400 text-amber-700 hover:bg-amber-50"
                }`}
              >
                {editingRegNo ? "Lock" : "✏ Edit"}
              </button>
            </div>
            {editingRegNo ? (
              <div className="space-y-2">
                <input
                  type="text"
                  name="RegistrationNumber"
                  value={formData.RegistrationNumber}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-400 focus:border-amber-400 text-sm font-mono bg-white"
                  placeholder="e.g., ABC/001"
                />
                <p className="text-xs text-amber-700">
                  ⚠ Changing this will also update the student's login username. Make sure the new number is unique.
                </p>
              </div>
            ) : (
              <div className="px-3 py-2 bg-white border border-amber-200 rounded-lg font-mono text-sm text-gray-800">
                {formData.RegistrationNumber}
              </div>
            )}
          </div>

          {/* ── Profile & Document Upload ────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Profile Image */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <User size={18} /> Profile Image
                </h3>
                {formData.ProfileImage && (
                  <button type="button" onClick={() => clearNewUpload("profile")} className="text-xs text-gray-500 hover:text-gray-700">
                    Clear new upload
                  </button>
                )}
              </div>

              {/* Hidden file inputs */}
              <input type="file" ref={profileFileRef} accept="image/*" onChange={(e) => handleFileChange(e, "profile")} className="hidden" id="profile-update-gallery" />
              <input type="file" ref={profileCameraRef} accept="image/*" capture="user" onChange={(e) => handleFileChange(e, "profile")} className="hidden" id="profile-update-camera" />

              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
                {profilePreview ? (
                  <div className="relative inline-block">
                    <div className="relative w-40 h-40 mx-auto overflow-hidden rounded-lg">
                      <img src={profilePreview} alt="Profile preview" className="w-full h-full object-cover" />
                    </div>
                    <div className="absolute -top-2 -right-2 flex gap-1">
                      {formData.ProfileImage ? (
                        <button type="button" onClick={() => clearNewUpload("profile")} className="bg-yellow-500 text-white p-1 rounded-full hover:bg-yellow-600 shadow" title="Clear new upload">
                          <X size={14} />
                        </button>
                      ) : (
                        <button type="button" onClick={() => removeFile("profile")} className="bg-red-500 text-white p-1 rounded-full hover:bg-red-600 shadow" title="Remove image">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    {/* Re-select buttons */}
                    <div className="flex gap-2 mt-3 justify-center">
                      <label htmlFor="profile-update-gallery" className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 cursor-pointer transition">
                        <ImageIcon size={12} /> Change
                      </label>
                      {isMobile && (
                        <label htmlFor="profile-update-camera" className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-blue-300 text-blue-600 hover:bg-blue-50 cursor-pointer transition">
                          <Camera size={12} /> Retake
                        </label>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-4">
                    <Upload className="mx-auto h-10 w-10 text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600 mb-3">Upload or capture profile photo</p>
                    <div className={`flex gap-2 justify-center ${!isMobile ? "flex-col items-center" : ""}`}>
                      <label htmlFor="profile-update-gallery" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 cursor-pointer transition shadow-sm">
                        <ImageIcon size={14} />
                        {isMobile ? "Gallery" : "Choose Image"}
                      </label>
                      {isMobile && (
                        <label htmlFor="profile-update-camera" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-700 text-white text-sm font-medium hover:bg-gray-800 cursor-pointer transition shadow-sm">
                          <Camera size={14} /> Camera
                        </label>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-2">PNG, JPG up to 5MB</p>
                  </div>
                )}
              </div>

              {removeProfileImage && (
                <div className="text-xs text-red-600 bg-red-50 p-2 rounded border border-red-100">
                  Profile image will be removed when you save changes.
                </div>
              )}
            </div>

            {/* Document Upload */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <FileText size={18} /> Documents
                </h3>
                {formData.DocumentImage && (
                  <button type="button" onClick={() => clearNewUpload("document")} className="text-xs text-gray-500 hover:text-gray-700">
                    Clear new upload
                  </button>
                )}
              </div>

              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
                <input type="file" ref={documentFileRef} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={(e) => handleFileChange(e, "document")} className="hidden" id="document-update-upload" />

                {documentPreview ? (
                  <div className="relative">
                    {documentPreview === "document" ? (
                      <div className="py-6">
                        <FileText className="mx-auto h-10 w-10 text-gray-400" />
                        <p className="mt-2 text-sm text-gray-600">New document uploaded</p>
                        <p className="text-xs text-gray-500">{formData.DocumentImage?.name}</p>
                      </div>
                    ) : (
                      <div className="relative w-40 h-40 mx-auto overflow-hidden rounded-lg">
                        <img src={documentPreview} className="w-full h-full object-cover" alt="document" />
                      </div>
                    )}
                    <div className="absolute -top-2 -right-2 flex gap-1">
                      {formData.DocumentImage ? (
                        <button type="button" onClick={() => clearNewUpload("document")} className="bg-yellow-500 text-white p-1 rounded-full hover:bg-yellow-600 shadow">
                          <X size={14} />
                        </button>
                      ) : (
                        <button type="button" onClick={() => removeFile("document")} className="bg-red-500 text-white p-1 rounded-full hover:bg-red-600 shadow">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label htmlFor="document-update-upload" className="cursor-pointer">
                    <div className="py-6">
                      <Upload className="mx-auto h-10 w-10 text-gray-400" />
                      <p className="mt-2 text-sm text-gray-600">Click to upload document</p>
                      <p className="text-xs text-gray-500">PDF, DOC, JPG, PNG up to 10MB</p>
                    </div>
                  </label>
                )}
              </div>

              {removeDocumentImage && (
                <div className="text-xs text-red-600 bg-red-50 p-2 rounded border border-red-100">
                  Document will be removed when you save changes.
                </div>
              )}
            </div>
          </div>

          {/* ── Form Fields ──────────────────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Personal Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 border-b pb-2">Personal Information</h3>

              {[
                { label: "First Name *", name: "StudentFirstName", type: "text", required: true },
                { label: "Last Name", name: "StudentLastName", type: "text" },
              ].map(({ label, name, type, required }) => (
                <div key={name}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                  <input type={type} name={name} value={(formData as any)[name]} onChange={handleChange} className={inputCls} required={required} />
                </div>
              ))}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gender *</label>
                <select name="Gender" value={formData.Gender} onChange={handleChange} className={inputCls} required>
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth *</label>
                <input type="date" name="Dob" value={formData.Dob} onChange={handleChange} className={inputCls} required />
              </div>
              <div>
  <label className="block text-sm font-medium text-gray-700 mb-1">
    Date of Joining *
  </label>
  <input
    type="date"
    name="DateOfJoining"
    value={formData.DateOfJoining}
    onChange={handleChange}
    className={inputCls}
    required
  />
</div>

              {[
                { label: "Religion", name: "Religion" },
                { label: "Caste", name: "Caste" },
                { label: "Branch Name", name: "BranchName" },
              ].map(({ label, name }) => (
                <div key={name}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                  <input type="text" name={name} value={(formData as any)[name]} onChange={handleChange} className={inputCls} />
                </div>
              ))}
            </div>

            {/* Parent Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 border-b pb-2">Parent Information</h3>

              {[
                { label: "Father's Name *", name: "FathersName", type: "text", required: true },
                { label: "Father's Mobile *", name: "FathersMobileNo", type: "tel", required: true },
                { label: "Mother's Name", name: "MothersName", type: "text" },
                { label: "Mother's Mobile", name: "MothersMobileNo", type: "tel" },
              ].map(({ label, name, type, required }) => (
                <div key={name}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                  <input type={type} name={name} value={(formData as any)[name]} onChange={handleChange} className={inputCls} required={required} />
                </div>
              ))}
            </div>

            {/* Contact Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 border-b pb-2">Contact Information</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number *</label>
                <input type="tel" name="ContactNo" value={formData.ContactNo} onChange={handleChange} className={inputCls} required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input type="email" name="EmailId" value={formData.EmailId} onChange={handleChange} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Address *</label>
                <textarea name="Address" value={formData.Address} onChange={handleChange} rows={3} className={inputCls} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[{ label: "City", name: "City" }, { label: "State", name: "State" }].map(({ label, name }) => (
                  <div key={name}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                    <input type="text" name={name} value={(formData as any)[name]} onChange={handleChange} className={inputCls} />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[{ label: "Pincode", name: "Pincode" }, { label: "Country", name: "Country" }].map(({ label, name }) => (
                  <div key={name}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                    <input type="text" name={name} value={(formData as any)[name]} onChange={handleChange} className={inputCls} />
                  </div>
                ))}
              </div>
            </div>

            {/* Education & Other */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 border-b pb-2">Education & Other Info</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Highest Qualification</label>
                <input type="text" name="HighestQualification" value={formData.HighestQualification} onChange={handleChange} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Qualification Year</label>
                <input type="number" name="QualificationYear" value={formData.QualificationYear} onChange={handleChange} className={inputCls} min="1900" max="2099" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Percentage</label>
                <input type="text" name="Percentage" value={formData.Percentage} onChange={handleChange} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference By</label>
                <input type="text" name="ReferenceBy" value={formData.ReferenceBy} onChange={handleChange} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Registration Fee</label>
                <input type="number" name="RegistratoinFee" value={formData.RegistratoinFee} onChange={handleChange} className={inputCls} min="0" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select name="Active" value={formData.Active} onChange={handleChange} className={inputCls}>
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* ── Actions ─────────────────────────────────────────────── */}
          <div className="flex justify-end gap-4 pt-6 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm transition" disabled={loading}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm transition">
              {loading ? (
                <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Updating...</>
              ) : (
                <><Save size={16} /> Update Student</>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ── Crop Modal ──────────────────────────────────────────────── */}
      {showCropModal && imageToCrop && (
        <ImageCropperModal
          imageSrc={imageToCrop}
          onCropDone={(file, previewUrl) => {
            setFormData((prev) => ({ ...prev, ProfileImage: file }));
            setProfilePreview(previewUrl);
            setRemoveProfileImage(false);
            setShowCropModal(false);
          }}
          onCancel={() => setShowCropModal(false)}
        />
      )}
    </div>
  );
}