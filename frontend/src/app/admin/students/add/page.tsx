"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  ArrowLeft,
  Save,
  Loader2,
  Upload,
  X,
  User,
  FileText,
  Camera,
  ImageIcon,
} from "lucide-react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";

// ─── Types ───────────────────────────────────────────────────────────────────
interface StudentInitialCode {
  StudInitialCodeId: number;
  StudInitialCode: string;
  Active: number;
}

interface Course {
  CourseId: number;
  CourseName: string;
  CourseFees: number;
  CourseDuration: number;
  Active: number;
}

interface FormData {
  StudInitialCodeId: string;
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
  QualificationYear: string;
  Percentage: string;
  RegistratoinFee: string;
  ReferenceBy: string;
  Status: string;
  Active: string;
  ProfileImage?: File | null;
  DocumentImage?: File | null;
  CourseIds?: number[];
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
  tl: "nw-resize", tc: "n-resize", tr: "ne-resize",
  ml: "w-resize",                   mr: "e-resize",
  bl: "sw-resize", bc: "s-resize", br: "se-resize",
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
    canvas.toBlob((blob) => {
      resolve(new File([blob!], "profile.jpeg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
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
    const maxW = container.clientWidth;
    const maxH = container.clientHeight;
    const s = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    setScale(s);
    setDisplaySize({ w: dw, h: dh });
    const side = Math.min(dw, dh) * 0.82;
    setCropBox({ x: (dw - side) / 2, y: (dh - side) / 2, w: side, h: side });
    setImgLoaded(true);
  }, []);

  const getPos = useCallback((e: React.PointerEvent | PointerEvent) => {
    const imgEl = imgRef.current!;
    const rect = imgEl.getBoundingClientRect();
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
      if (pos.x >= cropBox.x && pos.x <= cropBox.x + cropBox.w && pos.y >= cropBox.y && pos.y <= cropBox.y + cropBox.h) {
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
        nb.x = sb.x + dx; nb.y = sb.y + dy;
      } else {
        if (id.includes("l")) { nb.x = sb.x + dx; nb.w = sb.w - dx; }
        if (id.includes("r")) { nb.w = sb.w + dx; }
        if (id.includes("t")) { nb.y = sb.y + dy; nb.h = sb.h - dy; }
        if (id.includes("b")) { nb.h = sb.h + dy; }
        // keep square on corners
        if (!["tc","bc","ml","mr"].includes(id)) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3">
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
          <button
            onClick={onCancel}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Canvas */}
        <div
          className="flex-1 flex items-center justify-center bg-[#181818]"
          style={{ minHeight: 0, height: "420px" }}
        >
          <div
            ref={containerRef}
            className="relative flex items-center justify-center"
            style={{ width: "100%", height: "100%" }}
          >
            {/* Source image */}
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

            {/* Overlay + crop UI */}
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

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AddStudentPage() {
  const router = useRouter();
  const { user, token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [initialCodes, setInitialCodes] = useState<StudentInitialCode[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<number[]>([]);
  const [profilePreview, setProfilePreview] = useState<string | null>(null);
  const [documentPreview, setDocumentPreview] = useState<string | null>(null);
  const [generatedRegNo, setGeneratedRegNo] = useState<string>("");
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState({
    enabled: true,
    sendStudentWhatsApp: true,
    sendStudentSMS: true,
    sendParentWhatsApp: true,
    sendParentSMS: true,
  });

  const profileFileRef = useRef<HTMLInputElement>(null);
  const profileCameraRef = useRef<HTMLInputElement>(null);
  const documentFileRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<FormData>({
    StudInitialCodeId: "",
    RegistrationNumber: "",
    StudentFirstName: "",
    StudentLastName: "",
    Gender: "",
    Dob: new Date().toISOString().split("T")[0],
    DateOfJoining: new Date().toISOString().split("T")[0],
    Religion: "",
    Caste: "",
    FathersName: "",
    FathersMobileNo: "",
    MothersName: "",
    MothersMobileNo: "",
    BranchName: "",
    Address: "",
    City: "",
    State: "",
    Country: "India",
    Pincode: "",
    ContactNo: "",
    EmailId: "",
    HighestQualification: "",
    QualificationYear: "",
    Percentage: "",
    RegistratoinFee: "0",
    ReferenceBy: "",
    Status: "1",
    Active: "1",
    CourseIds: [],
  });

  // Detect mobile
  useEffect(() => {
    setIsMobile(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    if (token) {
      fetchInitialCodes();
      fetchCourses();
    }
  }, [token]);

  useEffect(() => {
    if (formData.StudInitialCodeId && formData.RegistrationNumber) {
      const selectedCode = initialCodes.find(
        (code) => code.StudInitialCodeId.toString() === formData.StudInitialCodeId
      );
      if (selectedCode) {
        setGeneratedRegNo(`${selectedCode.StudInitialCode}/${formData.RegistrationNumber}`);
      }
    } else {
      setGeneratedRegNo("");
    }
  }, [formData.StudInitialCodeId, formData.RegistrationNumber, initialCodes]);

  const fetchInitialCodes = async () => {
    try {
      const response = await fetch("/api/admin/table/StudentInitialCode", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setInitialCodes(data.filter((c: StudentInitialCode) => c.Active === 1));
      } else throw new Error("Unauthorized");
    } catch {
      toast.error("Failed to load initial codes");
    }
  };

  const fetchCourses = async () => {
    try {
      const response = await fetch("/api/admin/courses", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setCourses(data.filter((c: Course) => c.Active === 1));
      } else throw new Error("Unauthorized");
    } catch {
      toast.error("Failed to load courses");
    }
  };

  // Open cropper for any image source (gallery or camera)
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
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => setDocumentPreview(reader.result as string);
        reader.readAsDataURL(file);
      } else {
        setDocumentPreview(null);
      }
    }
    // reset input so same file can be re-selected
    e.target.value = "";
  };

  const removeFile = (type: "profile" | "document") => {
    if (type === "profile") {
      setFormData((prev) => ({ ...prev, ProfileImage: null }));
      setProfilePreview(null);
      if (profileFileRef.current) profileFileRef.current.value = "";
      if (profileCameraRef.current) profileCameraRef.current.value = "";
    } else {
      setFormData((prev) => ({ ...prev, DocumentImage: null }));
      setDocumentPreview(null);
      if (documentFileRef.current) documentFileRef.current.value = "";
    }
  };

  const handleCourseToggle = (courseId: number) => {
    setSelectedCourses((prev) => {
      const newSelected = prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId];
      setFormData((prevData) => ({ ...prevData, CourseIds: newSelected }));
      return newSelected;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const formDataToSend = new FormData();
      Object.entries(formData).forEach(([key, value]) => {
        if (key !== "ProfileImage" && key !== "DocumentImage" && key !== "RegistrationNumber" && value !== undefined) {
          formDataToSend.append(key, value.toString());
        }
      });
      formDataToSend.append("RegistrationNumber", generatedRegNo);
      if (formData.ProfileImage) formDataToSend.append("profile", formData.ProfileImage);
      if (formData.DocumentImage) formDataToSend.append("document", formData.DocumentImage);
      selectedCourses.forEach((id) => formDataToSend.append("courseIds", id.toString()));
      formDataToSend.append("notificationPreferences", JSON.stringify(notifPrefs));

      const response = await fetch("/api/student/add", { method: "POST", body: formDataToSend });
      const data = await response.json();

      if (response.ok) {
        const queuedCount = data?.notificationsQueued ?? 0;
        toast.success(
          `Student added successfully!\nUsername: ${data.username}\nInitial Password: ${data.initialPassword}\nQueued Welcome Notifications: ${queuedCount} message(s)`,
          { autoClose: 10000 }
        );
    setFormData({
  StudInitialCodeId: "",
  RegistrationNumber: "",
  StudentFirstName: "",
  StudentLastName: "",
  Gender: "",
  Dob: new Date().toISOString().split("T")[0],
  DateOfJoining: new Date().toISOString().split("T")[0],
  Religion: "",
  Caste: "",
  FathersName: "",
  FathersMobileNo: "",
  MothersName: "",
  MothersMobileNo: "",
  BranchName: "",
  Address: "",
  City: "",
  State: "",
  Country: "India",
  Pincode: "",
  ContactNo: "",
  EmailId: "",
  HighestQualification: "",
  QualificationYear: "",
  Percentage: "",
  RegistratoinFee: "0",
  ReferenceBy: "",
  Status: "1",
  Active: "1",
  CourseIds: [],
});
        setSelectedCourses([]);
        setProfilePreview(null);
        setDocumentPreview(null);
        setGeneratedRegNo("");
        if (profileFileRef.current) profileFileRef.current.value = "";
        if (documentFileRef.current) documentFileRef.current.value = "";
        setTimeout(() => router.push("/admin/students"), 3000);
      } else {
        toast.error(`Error: ${data.message || "Failed to add student"}`);
      }
    } catch {
      toast.error("Failed to add student. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ── Input class helper ────────────────────────────────────────────────────
  const inputCls =
    "w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm";

  return (
    <div className="max-w-6xl mx-auto p-6">
      <ToastContainer position="top-right" autoClose={5000} />

      {/* Page Header */}
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4 text-sm"
        >
          <ArrowLeft size={16} /> Back to Students
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Add New Student</h1>
        <p className="text-gray-600 text-sm">Register a new student with profile and documents</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">

        {/* ── File Upload Section ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Profile Image */}
          <div className="space-y-3">
            <h3 className="font-semibold text-gray-900 border-b pb-2 flex items-center gap-2">
              <User size={18} /> Profile Image
            </h3>

            {/* Hidden inputs */}
            <input
              type="file"
              ref={profileFileRef}
              accept="image/*"
              onChange={(e) => handleFileChange(e, "profile")}
              className="hidden"
              id="profile-gallery"
            />
            <input
              type="file"
              ref={profileCameraRef}
              accept="image/*"
              capture="user"
              onChange={(e) => handleFileChange(e, "profile")}
              className="hidden"
              id="profile-camera"
            />

            <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
              {profilePreview ? (
                <div className="relative inline-block">
                  <div className="relative w-40 h-40 mx-auto">
                    <Image
                      src={profilePreview}
                      alt="Profile preview"
                      fill
                      className="object-cover rounded-lg"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile("profile")}
                    className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full shadow"
                  >
                    <X size={14} />
                  </button>
                  {/* Re-select buttons below preview */}
                  <div className="flex gap-2 mt-3 justify-center">
                    <label
                      htmlFor="profile-gallery"
                      className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 cursor-pointer transition"
                    >
                      <ImageIcon size={13} /> Change
                    </label>
                    {isMobile && (
                      <label
                        htmlFor="profile-camera"
                        className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-blue-300 text-blue-600 hover:bg-blue-50 cursor-pointer transition"
                      >
                        <Camera size={13} /> Retake
                      </label>
                    )}
                  </div>
                </div>
              ) : (
                <div className="py-4">
                  <Upload className="mx-auto h-10 w-10 text-gray-400 mb-2" />
                  <p className="text-sm text-gray-600 mb-3">Upload or capture profile photo</p>

                  {/* Two action buttons */}
                  <div className={`flex gap-2 justify-center ${isMobile ? "" : "flex-col items-center"}`}>
                    <label
                      htmlFor="profile-gallery"
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 cursor-pointer transition shadow-sm"
                    >
                      <ImageIcon size={15} />
                      {isMobile ? "Gallery" : "Choose Image"}
                    </label>

                    {isMobile && (
                      <label
                        htmlFor="profile-camera"
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-700 text-white text-sm font-medium hover:bg-gray-800 cursor-pointer transition shadow-sm"
                      >
                        <Camera size={15} />
                        Camera
                      </label>
                    )}
                  </div>

                  <p className="text-xs text-gray-400 mt-2">PNG, JPG up to 5MB</p>
                </div>
              )}
            </div>
          </div>

          {/* Document Upload */}
          <div className="space-y-3">
            <h3 className="font-semibold text-gray-900 border-b pb-2 flex items-center gap-2">
              <FileText size={18} /> Documents
            </h3>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
              <input
                type="file"
                ref={documentFileRef}
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => handleFileChange(e, "document")}
                className="hidden"
                id="document-upload"
              />
              {documentPreview ? (
                <div className="relative">
                  {documentPreview.startsWith("data:image") ? (
                    <div className="relative w-40 h-40 mx-auto">
                      <Image src={documentPreview} alt="Document preview" fill className="object-cover rounded-lg" />
                    </div>
                  ) : (
                    <div className="py-6">
                      <FileText className="mx-auto h-10 w-10 text-gray-400" />
                      <p className="mt-2 text-sm text-gray-600">Document uploaded</p>
                      <p className="text-xs text-gray-500">{formData.DocumentImage?.name}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile("document")}
                    className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full shadow"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <label htmlFor="document-upload" className="cursor-pointer">
                  <div className="py-6">
                    <Upload className="mx-auto h-10 w-10 text-gray-400" />
                    <p className="mt-2 text-sm text-gray-600">Click to upload document</p>
                    <p className="text-xs text-gray-500">PDF, DOC, JPG, PNG up to 10MB</p>
                  </div>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* ── Registration Number ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-blue-50 rounded-lg">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Initial Code *</label>
            <select name="StudInitialCodeId" value={formData.StudInitialCodeId} onChange={handleChange} className={inputCls} required>
              <option value="">Select Code</option>
              {initialCodes.map((code) => (
                <option key={code.StudInitialCodeId} value={code.StudInitialCodeId}>
                  {code.StudInitialCode}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Student Number *</label>
            <input type="text" name="RegistrationNumber" value={formData.RegistrationNumber} onChange={handleChange} className={inputCls} placeholder="e.g., 001" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Generated Registration Number</label>
            <div className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg text-sm">
              <span className="font-mono text-gray-800">{generatedRegNo || "Select code and enter number"}</span>
            </div>
          </div>
        </div>

        {/* ── Form Grid ──────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Personal Information</h3>
            {[
              { label: "First Name *", name: "StudentFirstName", required: true },
              { label: "Last Name", name: "StudentLastName" },
            ].map(({ label, name, required }) => (
              <div key={name}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                <input type="text" name={name} value={(formData as any)[name]} onChange={handleChange} className={inputCls} required={required} />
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
              { label: "Mother's Name *", name: "MothersName", type: "text", required: true },
              { label: "Mother's Mobile", name: "MothersMobileNo", type: "tel" },
            ].map(({ label, name, type, required }) => (
              <div key={name}>
                <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                <input type={type} name={name} value={(formData as any)[name]} onChange={handleChange} className={inputCls} required={required} />
              </div>
            ))}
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
              <label className="block text-sm font-medium text-gray-700 mb-1">Branch Name</label>
              <input type="text" name="BranchName" value={formData.BranchName} onChange={handleChange} className={inputCls} />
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

          {/* Education Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Education Information</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Highest Qualification</label>
              <input type="text" name="HighestQualification" value={formData.HighestQualification} onChange={handleChange} className={inputCls} placeholder="e.g., B.Tech, B.Sc" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Qualification Year</label>
              <input type="number" name="QualificationYear" value={formData.QualificationYear} onChange={handleChange} className={inputCls} min="1900" max="2099" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Percentage</label>
              <input type="text" name="Percentage" value={formData.Percentage} onChange={handleChange} className={inputCls} placeholder="e.g., 75%" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Reference By</label>
              <input type="text" name="ReferenceBy" value={formData.ReferenceBy} onChange={handleChange} className={inputCls} placeholder="Who referred this student?" />
            </div>
          </div>
        </div>

        {/* ── Automated Registration Notifications (WhatsApp + SMS) ──────── */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                Automated Welcome &amp; Registration Notifications
              </h3>
              <p className="text-xs text-gray-600">
                Queued atomically in SQL Server upon registration and delivered safely via OpenWA WhatsApp &amp; TextBee SMS
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs.enabled}
                onChange={(e) =>
                  setNotifPrefs((p) => ({ ...p, enabled: e.target.checked }))
                }
              />
              Enable Registration Dispatch
            </label>
          </div>

          {notifPrefs.enabled && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              {[
                ["sendStudentWhatsApp", "1. Student WhatsApp Welcome"],
                ["sendStudentSMS", "2. Student SMS Confirmation"],
                ["sendParentWhatsApp", "3. Parent WhatsApp Confirmation"],
                ["sendParentSMS", "4. Parent SMS Confirmation"],
              ].map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center gap-2 rounded-lg border border-amber-200/80 bg-white px-3 py-2 font-medium text-gray-800 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={(notifPrefs as any)[field]}
                    onChange={(e) =>
                      setNotifPrefs((p) => ({
                        ...p,
                        [field]: e.target.checked,
                      }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          )}
        </div>

        {/* ── Actions ────────────────────────────────────────────────────── */}
        <div className="flex justify-end gap-4 pt-6 border-t">
          <button type="button" onClick={() => router.back()} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm" disabled={loading}>
            Cancel
          </button>
          <button type="submit" disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm">
            {loading ? (
              <><Loader2 size={16} className="animate-spin" /> Adding Student...</>
            ) : (
              <><Save size={16} /> Add Student</>
            )}
          </button>
        </div>
      </form>

      {/* ── Crop Modal ──────────────────────────────────────────────────── */}
      {showCropModal && imageToCrop && (
        <ImageCropperModal
          imageSrc={imageToCrop}
          onCropDone={(file, previewUrl) => {
            setFormData((prev) => ({ ...prev, ProfileImage: file }));
            setProfilePreview(previewUrl);
            setShowCropModal(false);
          }}
          onCancel={() => setShowCropModal(false)}
        />
      )}

      {/* ── Note Box ───────────────────────────────────────────────────── */}
      <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-800 mb-2">Note:</h4>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• Student login will be created automatically with username as Registration Number</li>
          <li>• Initial password: DDMMYYYY (based on date of birth)</li>
          <li>• Student can change password after first login</li>
          <li>• Required fields are marked with *</li>
          <li>• Profile image size: Max 5MB (JPG, PNG, GIF)</li>
          <li>• Document size: Max 10MB (PDF, DOC, JPG, PNG)</li>
          <li>• Multiple courses can be assigned to a student</li>
        </ul>
      </div>
    </div>
  );
}