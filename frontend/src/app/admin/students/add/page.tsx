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
import { useAuth } from "@/context/AuthContext";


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
import Cropper from "react-easy-crop";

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
  
const [crop, setCrop] = useState({ x: 0, y: 0 });
const [zoom, setZoom] = useState(1);
const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
const [showCropModal, setShowCropModal] = useState(false);
const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const profileFileRef = useRef<HTMLInputElement>(null);
  const documentFileRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<FormData>({
    StudInitialCodeId: "",
    RegistrationNumber: "",
    StudentFirstName: "",
    StudentLastName: "",
    Gender: "",
    Dob: new Date().toISOString().split("T")[0],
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

  // Fetch initial codes and courses
useEffect(() => {
  if (token) {
    fetchInitialCodes();
    fetchCourses();
  }
}, [token]);


  // Generate registration number
  useEffect(() => {
    if (formData.StudInitialCodeId && formData.RegistrationNumber) {
      const selectedCode = initialCodes.find(
        code => code.StudInitialCodeId.toString() === formData.StudInitialCodeId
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
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (response.ok) {
      const data = await response.json();
      setInitialCodes(data.filter((code: StudentInitialCode) => code.Active === 1));
    } else {
      throw new Error("Unauthorized");
    }
  } catch (error) {
    console.error("Error fetching initial codes:", error);
    toast.error("Failed to load initial codes");
  }
};



const fetchCourses = async () => {
  try {
    const response = await fetch("/api/admin/courses", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (response.ok) {
      const data = await response.json();
      setCourses(data.filter((course: Course) => course.Active === 1));
    } else {
      throw new Error("Unauthorized");
    }
  } catch (error) {
    console.error("Error fetching courses:", error);
    toast.error("Failed to load courses");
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

  const reader = new FileReader();
  reader.onloadend = () => {
    setImageToCrop(reader.result as string);
    setShowCropModal(true);   // open crop modal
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

  const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
const image = new window.Image();    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", error => reject(error));
    image.src = url;
  });

const getCroppedImg = async (imageSrc: string, cropPixels: any) => {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  canvas.width = cropPixels.width;
  canvas.height = cropPixels.height;

  ctx?.drawImage(
    image,
    cropPixels.x,
    cropPixels.y,
    cropPixels.width,
    cropPixels.height,
    0,
    0,
    cropPixels.width,
    cropPixels.height
  );

  return new Promise<File>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "profile.jpeg", {
        type: "image/jpeg",
      });
      resolve(file);
    }, "image/jpeg");
  });
};

  const handleCourseToggle = (courseId: number) => {
    setSelectedCourses(prev => {
      const newSelected = prev.includes(courseId)
        ? prev.filter(id => id !== courseId)
        : [...prev, courseId];
      setFormData(prevData => ({ ...prevData, CourseIds: newSelected }));
      return newSelected;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formDataToSend = new FormData();

      // Append all form data
      Object.entries(formData).forEach(([key, value]) => {
        if (key !== "ProfileImage" && key !== "DocumentImage" &&  key !== "RegistrationNumber" &&  value !== undefined) {
          formDataToSend.append(key, value.toString());
        }
      });
      
      formDataToSend.append("RegistrationNumber", generatedRegNo);

      // Append files if they exist
      if (formData.ProfileImage) {
        formDataToSend.append("profile", formData.ProfileImage);
      }
      if (formData.DocumentImage) {
        formDataToSend.append("document", formData.DocumentImage);
      }



      // Append selected courses
      selectedCourses.forEach(courseId => {
        formDataToSend.append("courseIds", courseId.toString());
      });

      const response = await fetch("/api/student/add", {
        method: "POST",
        body: formDataToSend,
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(
          `Student added successfully!\nUsername: ${data.username}\nInitial Password: ${data.initialPassword}`,
          { autoClose: 10000 }
        );
        
        // Reset form after success
        setFormData({
          StudInitialCodeId: "",
          RegistrationNumber: "",
          StudentFirstName: "",
          StudentLastName: "",
          Gender: "",
          Dob: new Date().toISOString().split("T")[0],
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
        
        // Clear file inputs
        if (profileFileRef.current) profileFileRef.current.value = "";
        if (documentFileRef.current) documentFileRef.current.value = "";
        
        // Navigate after delay
        setTimeout(() => {
          router.push("/admin/students");
        }, 3000);
      } else {
        toast.error(`Error: ${data.message || "Failed to add student"}`);
      }
    } catch (error) {
      console.error("Error adding student:", error);
      toast.error("Failed to add student. Please try again.");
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
          <ArrowLeft size={16} /> Back to Students
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Add New Student</h1>
        <p className="text-gray-600">Register a new student with profile and documents</p>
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

        {/* Registration Number Generation */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-blue-50 rounded-lg">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Initial Code *
            </label>
            <select
              name="StudInitialCodeId"
              value={formData.StudInitialCodeId}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
            >
              <option value="">Select Code</option>
              {initialCodes.map((code) => (
                <option key={code.StudInitialCodeId} value={code.StudInitialCodeId}>
                  {code.StudInitialCode}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Student Number *
            </label>
            <input
              type="text"
              name="RegistrationNumber"
              value={formData.RegistrationNumber}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="e.g., 001"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Generated Registration Number
            </label>
            <div className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg">
              <span className="font-mono text-gray-800">
                {generatedRegNo || "Select code and enter number"}
              </span>
            </div>
          </div>
        </div>

        {/* Course Assignment Section
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="font-semibold text-gray-900 border-b pb-2 mb-4">Course Assignment</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {courses.map((course) => (
              <div
                key={course.CourseId}
                className={`p-4 border rounded-lg cursor-pointer transition-all ${
                  selectedCourses.includes(course.CourseId)
                    ? "bg-blue-50 border-blue-300"
                    : "bg-white border-gray-300 hover:bg-gray-50"
                }`}
                onClick={() => handleCourseToggle(course.CourseId)}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedCourses.includes(course.CourseId)}
                    onChange={() => handleCourseToggle(course.CourseId)}
                    className="h-4 w-4 text-blue-600"
                  />
                  <div>
                    <h4 className="font-medium text-gray-900">{course.CourseName}</h4>
                    <p className="text-sm text-gray-600">
                      Duration: {course.CourseDuration} months | 
                      Fees: ₹{course.CourseFees}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {selectedCourses.length > 0 && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-700">
                Selected {selectedCourses.length} course(s)
              </p>
            </div>
          )}
        </div>  */}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Personal Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Personal Information</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                First Name *
              </label>
              <input
                type="text"
                name="StudentFirstName"
                value={formData.StudentFirstName}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Last Name
              </label>
              <input
                type="text"
                name="StudentLastName"
                value={formData.StudentLastName}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
                Date of Birth *
              </label>
              <input
                type="date"
                name="Dob"
                value={formData.Dob}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Religion
              </label>
              <input
                type="text"
                name="Religion"
                value={formData.Religion}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Caste
              </label>
              <input
                type="text"
                name="Caste"
                value={formData.Caste}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Parent Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Parent Information</h3>
            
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
                Father's Mobile *
              </label>
              <input
                type="tel"
                name="FathersMobileNo"
                value={formData.FathersMobileNo}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mother's Name *
              </label>
              <input
                type="text"
                name="MothersName"
                value={formData.MothersName}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mother's Mobile
              </label>
              <input
                type="tel"
                name="MothersMobileNo"
                value={formData.MothersMobileNo}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Registration Fee
              </label>
              <input
                type="number"
                name="RegistratoinFee"
                value={formData.RegistratoinFee}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                min="0"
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
                name="ContactNo"
                value={formData.ContactNo}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                name="EmailId"
                value={formData.EmailId}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Branch Name
              </label>
              <input
                type="text"
                name="BranchName"
                value={formData.BranchName}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Address *
              </label>
              <textarea
                name="Address"
                value={formData.Address}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  City
                </label>
                <input
                  type="text"
                  name="City"
                  value={formData.City}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  State
                </label>
                <input
                  type="text"
                  name="State"
                  value={formData.State}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pincode
                </label>
                <input
                  type="text"
                  name="Pincode"
                  value={formData.Pincode}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Country
                </label>
                <input
                  type="text"
                  name="Country"
                  value={formData.Country}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Education Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 border-b pb-2">Education Information</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Highest Qualification
              </label>
              <input
                type="text"
                name="HighestQualification"
                value={formData.HighestQualification}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., B.Tech, B.Sc"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Qualification Year
              </label>
              <input
                type="number"
                name="QualificationYear"
                value={formData.QualificationYear}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                min="1900"
                max="2099"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Percentage
              </label>
              <input
                type="text"
                name="Percentage"
                value={formData.Percentage}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="e.g., 75%"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reference By
              </label>
              <input
                type="text"
                name="ReferenceBy"
                value={formData.ReferenceBy}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Who referred this student?"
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
                Adding Student...
              </>
            ) : (
              <>
                <Save size={16} />
                Add Student
              </>
            )}
          </button>
        </div>
      </form>
      
{showCropModal && imageToCrop && (
  <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
    <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-6 relative animate-fadeIn">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-semibold text-gray-800">
          Adjust Profile Photo
        </h3>
        <button
          onClick={() => setShowCropModal(false)}
          className="text-gray-500 hover:text-red-500 text-xl"
        >
          ✕
        </button>
      </div>

      {/* Crop Area */}
<div className="relative w-full h-[450px] bg-gray-100 rounded-xl overflow-hidden">
  <Cropper
    image={imageToCrop}
    crop={crop}
    zoom={zoom}
    aspect={1}                 // Perfect square
    cropShape="rect"           // Force square
    showGrid={true}
    minZoom={1}
    maxZoom={4}                // More zoom freedom for mobile photos
    restrictPosition={false}   // Allow free side adjustment
    objectFit="cover"
    onCropChange={setCrop}
    onZoomChange={setZoom}
    onCropComplete={(_, croppedPixels) =>
      setCroppedAreaPixels(croppedPixels)
    }
  />
</div>

      {/* Zoom Slider */}
     <div className="mt-6">
  <div className="flex justify-between text-sm text-gray-600 mb-2">
    <span>Fit</span>
    <span>Zoom In</span>
  </div>

  <input
    type="range"
    value={zoom}
    min={1}
    max={4}
    step={0.05}
    onChange={(e) => setZoom(Number(e.target.value))}
    className="w-full accent-blue-600 cursor-pointer"
  />
</div>

      {/* Buttons */}
      <div className="mt-6 flex justify-end gap-3">
        <button
          onClick={() => setShowCropModal(false)}
          className="px-5 py-2 rounded-lg border border-gray-300 hover:bg-gray-100 transition"
        >
          Cancel
        </button>

        <button
          onClick={async () => {
            if (!imageToCrop || !croppedAreaPixels) return;

            const croppedFile = await getCroppedImg(
              imageToCrop,
              croppedAreaPixels
            );

            const previewUrl = URL.createObjectURL(croppedFile);

            setFormData((prev) => ({
              ...prev,
              ProfileImage: croppedFile,
            }));

            setProfilePreview(previewUrl);
            setShowCropModal(false);
          }}
          className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition shadow-md"
        >
          Save Photo
        </button>
      </div>
    </div>
  </div>
)}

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