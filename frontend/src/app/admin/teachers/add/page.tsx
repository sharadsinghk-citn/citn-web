"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  ArrowLeft,
  Save,
  Loader2,
  Upload,
  X,
  Eye,
  Download,
  User,
  FileText,
} from "lucide-react";
import Image from "next/image";

interface EmployeeInitialCode {
  EmpInitialCodeId: number;
  EmpInitialCode: string;
}

interface FormData {
  EmpInitialCodeId: string;
  EmpCodeNumber: string;
  EmployeeName: string;
  EmployeeTypeId: string;
  PostTypeId: string;
  DOJ: string;
  FathersName: string;
  Gender: string;
  Salary: string;
  Married: string;
  PresentAddress: string;
  PermanentAddress: string;
  MobileNo: string;
  EmailId: string;
  EducationQualification: string;
  ProfessionalQualification: string;
  TotalExperience: string;
  ReferenceBy: string;
  LastWorkingPlace: string;
  Active: string;
  ProfileImage?: File | null;
  DocumentImage?: File | null;
}

export default function AddTeacherPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [initialCodes, setInitialCodes] = useState<EmployeeInitialCode[]>([]);
  const [profilePreview, setProfilePreview] = useState<string | null>(null);
  const [documentPreview, setDocumentPreview] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string>("");
  
  const profileFileRef = useRef<HTMLInputElement>(null);
  const documentFileRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<FormData>({
    EmpInitialCodeId: "",
    EmpCodeNumber: "",
    EmployeeName: "",
    EmployeeTypeId: "2", // Teacher
    PostTypeId: "",
    DOJ: new Date().toISOString().split("T")[0],
    FathersName: "",
    Gender: "",
    Salary: "",
    Married: "0",
    PresentAddress: "",
    PermanentAddress: "",
    MobileNo: "",
    EmailId: "",
    EducationQualification: "",
    ProfessionalQualification: "",
    TotalExperience: "",
    ReferenceBy: "",
    LastWorkingPlace: "",
    Active: "1",
  });

  // Fetch initial codes
  useEffect(() => {
    fetchInitialCodes();
  }, []);

  // Generate employee code
  useEffect(() => {
    if (formData.EmpInitialCodeId && formData.EmpCodeNumber) {
      const selectedCode = initialCodes.find(
        code => code.EmpInitialCodeId.toString() === formData.EmpInitialCodeId
      );
      if (selectedCode) {
        setGeneratedCode(`${selectedCode.EmpInitialCode}/${formData.EmpCodeNumber}`);
      }
    } else {
      setGeneratedCode("");
    }
  }, [formData.EmpInitialCodeId, formData.EmpCodeNumber, initialCodes]);

  const fetchInitialCodes = async () => {
    try {
      const response = await fetch("/api/admin/employee-initial-codes");
      if (response.ok) {
        const data = await response.json();
        setInitialCodes(data);
      }
    } catch (error) {
      console.error("Error fetching initial codes:", error);
    }
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "profile" | "document"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (type === "profile") {
      if (!file.type.startsWith("image/")) {
        toast.error("Please upload an image file for profile");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Profile image size should be less than 5MB");
        return;
      }
      setFormData(prev => ({ ...prev, ProfileImage: file }));
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Document size should be less than 10MB");
        return;
      }
      setFormData(prev => ({ ...prev, DocumentImage: file }));
      
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setDocumentPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setDocumentPreview(null);
      }
    }
  };

  const removeFile = (type: "profile" | "document") => {
    if (type === "profile") {
      setFormData(prev => ({ ...prev, ProfileImage: null }));
      setProfilePreview(null);
      if (profileFileRef.current) profileFileRef.current.value = "";
    } else {
      setFormData(prev => ({ ...prev, DocumentImage: null }));
      setDocumentPreview(null);
      if (documentFileRef.current) documentFileRef.current.value = "";
    }
  };

const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoading(true);

  try {
    const formDataToSend = new FormData();

    /* ================= ADD GENERATED EMP CODE ================= */
    if (!generatedCode) {
      toast.error("Employee Code not generated");
      setLoading(false);
      return;
    }

    formDataToSend.append("EmpCode", generatedCode); // ✅ REQUIRED BY BACKEND

    /* ================= APPEND OTHER FORM DATA ================= */
    Object.entries(formData).forEach(([key, value]) => {
      if (
        key !== "ProfileImage" &&
        key !== "DocumentImage" &&
        value !== undefined &&
        value !== null
      ) {
        // Fix Salary → INT
        if (key === "Salary") {
          formDataToSend.append(key, parseInt(value).toString());
        } else {
          formDataToSend.append(key, value.toString());
        }
      }
    });

    /* ================= FILE UPLOAD ================= */
    if (formData.ProfileImage) {
      formDataToSend.append("profile", formData.ProfileImage);
    }

    if (formData.DocumentImage) {
      formDataToSend.append("document", formData.DocumentImage);
    }

    /* ================= API CALL ================= */
    const response = await fetch("/api/admin/employee", {
      method: "POST",
      body: formDataToSend,
    });

    const data = await response.json();

    /* ================= RESPONSE ================= */
    if (response.ok) {
      toast.success(
        `Teacher added successfully!\nUsername: ${data.username}\nDefault Password: ${data.defaultPass}`,
        { autoClose: 10000 }
      );

      // Reset form
      setFormData({
        EmpInitialCodeId: "",
        EmpCodeNumber: "",
        EmployeeName: "",
        EmployeeTypeId: "2",
        PostTypeId: "",
        DOJ: new Date().toISOString().split("T")[0],
        FathersName: "",
        Gender: "",
        Salary: "",
        Married: "0",
        PresentAddress: "",
        PermanentAddress: "",
        MobileNo: "",
        EmailId: "",
        EducationQualification: "",
        ProfessionalQualification: "",
        TotalExperience: "",
        ReferenceBy: "",
        LastWorkingPlace: "",
        Active: "1",
      });

      setProfilePreview(null);
      setDocumentPreview(null);
      setGeneratedCode("");

      if (profileFileRef.current) profileFileRef.current.value = "";
      if (documentFileRef.current) documentFileRef.current.value = "";

      setTimeout(() => {
        router.push("/admin/teachers");
      }, 3000);
    } else {
      toast.error(`Error: ${data.message || "Failed to add teacher"}`);
    }
  } catch (error) {
    console.error("Error adding teacher:", error);
    toast.error("Failed to add teacher. Please try again.");
  } finally {
    setLoading(false);
  }
};


  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <ToastContainer position="top-right" autoClose={5000} />
      
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft size={16} /> Back to Teachers
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Add New Teacher</h1>
        <p className="text-gray-600">Create a new teacher account with profile and documents</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* File Upload Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Profile Image Upload */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2 flex items-center gap-2">
              <User size={18} /> Profile Image
            </h3>
            
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
              <input
                type="file"
                ref={profileFileRef}
                accept="image/*"
                onChange={(e) => handleFileChange(e, "profile")}
                className="hidden"
                id="profile-upload"
              />
              
              {profilePreview ? (
                <div className="relative">
                  <div className="relative w-48 h-48 mx-auto">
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
                    className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label htmlFor="profile-upload" className="cursor-pointer">
                  <div className="py-8">
                    <Upload className="mx-auto h-12 w-12 text-gray-400" />
                    <p className="mt-2 text-sm text-gray-600">
                      Click to upload profile image
                    </p>
                    <p className="text-xs text-gray-500">PNG, JPG, GIF up to 5MB</p>
                  </div>
                </label>
              )}
            </div>
          </div>

          {/* Document Upload */}
          <div className="space-y-4">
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
                    <div className="relative w-48 h-48 mx-auto">
                      <Image
                        src={documentPreview}
                        alt="Document preview"
                        fill
                        className="object-cover rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className="py-8">
                      <FileText className="mx-auto h-12 w-12 text-gray-400" />
                      <p className="mt-2 text-sm text-gray-600">Document uploaded</p>
                      <p className="text-xs text-gray-500">
                        {formData.DocumentImage?.name}
                      </p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile("document")}
                    className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label htmlFor="document-upload" className="cursor-pointer">
                  <div className="py-8">
                    <Upload className="mx-auto h-12 w-12 text-gray-400" />
                    <p className="mt-2 text-sm text-gray-600">
                      Click to upload document
                    </p>
                    <p className="text-xs text-gray-500">
                      PDF, DOC, JPG, PNG up to 10MB
                    </p>
                  </div>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Employee Code Generation */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-blue-50 rounded-lg">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Initial Code *
            </label>
            <select
              name="EmpInitialCodeId"
              value={formData.EmpInitialCodeId}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            >
              <option value="">Select Code</option>
              {initialCodes.map((code) => (
                <option key={code.EmpInitialCodeId} value={code.EmpInitialCodeId}>
                  {code.EmpInitialCode}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Employee Number *
            </label>
            <input
              type="text"
              name="EmpCodeNumber"
              value={formData.EmpCodeNumber}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="e.g., 101"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Generated Employee Code
            </label>
            <div className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg">
              <span className="font-mono text-gray-800">
                {generatedCode || "Select code and enter number"}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Basic Information</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                name="EmployeeName"
                value={formData.EmployeeName}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Position *
              </label>
              <select
                name="PostTypeId"
                value={formData.PostTypeId}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              >
                <option value="">Select Position</option>
                <option value="1">Principal</option>
                <option value="2">Head of Department</option>
                <option value="3">Senior Teacher</option>
                <option value="4">Teacher</option>
                <option value="5">Assistant Teacher</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date of Joining *
              </label>
              <input
                type="date"
                name="DOJ"
                value={formData.DOJ}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                name="Active"
                value={formData.Active}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </div>
          </div>

          {/* Contact Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Contact Information</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mobile Number *
              </label>
              <input
                type="tel"
                name="MobileNo"
                value={formData.MobileNo}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                name="EmailId"
                value={formData.EmailId}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Gender *
              </label>
              <select
                name="Gender"
                value={formData.Gender}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Monthly Salary *
              </label>
              <input
                type="number"
                name="Salary"
                value={formData.Salary}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                step="1"
                required
              />
            </div>
          </div>

          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Personal Information</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Father's Name *
              </label>
              <input
                type="text"
                name="FathersName"
                value={formData.FathersName}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Marital Status
              </label>
              <select
                name="Married"
                value={formData.Married}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="0">Single</option>
                <option value="1">Married</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Education Qualification
              </label>
              <input
                type="text"
                name="EducationQualification"
                value={formData.EducationQualification}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., M.Tech, B.Ed"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Total Experience
              </label>
              <input
                type="text"
                name="TotalExperience"
                value={formData.TotalExperience}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., 5 years"
              />
            </div>
          </div>

          {/* Address & Additional Info */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Address & Additional Info</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Present Address *
              </label>
              <textarea
                name="PresentAddress"
                value={formData.PresentAddress}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Current residential address"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Permanent Address
              </label>
              <textarea
                name="PermanentAddress"
                value={formData.PermanentAddress}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Permanent address"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Professional Qualification
              </label>
              <input
                type="text"
                name="ProfessionalQualification"
                value={formData.ProfessionalQualification}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., NPTEL Certification"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Last Working Place
              </label>
              <input
                type="text"
                name="LastWorkingPlace"
                value={formData.LastWorkingPlace}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Previous organization"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-4 pt-6 border-t">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Adding Teacher...
              </>
            ) : (
              <>
                <Save size={16} />
                Add Teacher
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-800 mb-2">Note:</h4>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• Teacher login will be automatically created with username: [email]@citn.com</li>
          <li>• Default password: Teacher@123</li>
          <li>• Teacher can change password after first login</li>
          <li>• Required fields are marked with *</li>
          <li>• Profile image size: Max 5MB (JPG, PNG, GIF)</li>
          <li>• Document size: Max 10MB (PDF, DOC, JPG, PNG)</li>
        </ul>
      </div>
    </div>
  );
}