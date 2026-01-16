"use client";

import { useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { X, Save, Upload, User, FileText, Trash2 } from "lucide-react";
import Image from "next/image";
import { env } from "node:process";

interface StudentProfile {
  StudentId: number;
  StudInitialCodeId: number;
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
  
  const profileFileRef = useRef<HTMLInputElement>(null);
  const documentFileRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    StudInitialCodeId: student.StudInitialCodeId?.toString() || "",
    RegistrationNumber: student.RegistrationNumber || "",
    StudentFirstName: student.StudentFirstName,
    StudentLastName: student.StudentLastName || "",
    Gender: student.Gender || "",
    Dob: student.Dob ? student.Dob.split('T')[0] : "",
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

  // Fetch initial codes, courses, and assigned courses
  useEffect(() => {
    fetchInitialCodes();
    fetchCourses();
    //fetchAssignedCourses();
    
    // Set previews from existing student data
    if (student.ProfileImage) {
      setProfilePreview(`/api/students/${student.StudentId}/photo`);
    }
    if (student.DocumentImage) {
      setDocumentPreview(`/api/students/${student.StudentId}/document`);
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
      setRemoveProfileImage(false);
      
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
      setRemoveDocumentImage(false);
      
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setDocumentPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setDocumentPreview("document");
      }
    }
  };

  const removeFile = (type: "profile" | "document") => {
    if (type === "profile") {
      if (profileFileRef.current) profileFileRef.current.value = "";
      setFormData(prev => ({ ...prev, ProfileImage: null }));
      if (student.ProfileImage) {
        setRemoveProfileImage(true);
      }
      setProfilePreview(null);
      toast.info("Profile image will be removed on save");
    } else {
      if (documentFileRef.current) documentFileRef.current.value = "";
      setFormData(prev => ({ ...prev, DocumentImage: null }));
      if (student.DocumentImage) {
        setRemoveDocumentImage(true);
      }
      setDocumentPreview(null);
      toast.info("Document will be removed on save");
    }
  };

  const clearNewUpload = (type: "profile" | "document") => {
    if (type === "profile") {
      if (formData.ProfileImage) {
        setFormData(prev => ({ ...prev, ProfileImage: null }));
        setProfilePreview(student.ProfileImage ? `/api/student/${student.StudentId}/photo` : null);
        if (profileFileRef.current) profileFileRef.current.value = "";
      }
    } else {
      if (formData.DocumentImage) {
        setFormData(prev => ({ ...prev, DocumentImage: null }));
        setDocumentPreview(student.DocumentImage ? `/api/student/${student.StudentId}/document` : null);
        if (documentFileRef.current) documentFileRef.current.value = "";
      }
    }
  };

  const handleCourseToggle = (courseId: number) => {
    setSelectedCourses(prev => {
      const newSelected = prev.includes(courseId)
        ? prev.filter(id => id !== courseId)
        : [...prev, courseId];
      return newSelected;
    });
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formDataToSend = new FormData();

      // Append all form data
      Object.entries(formData).forEach(([key, value]) => {
        if (key !== "ProfileImage" && key !== "DocumentImage" && value != null) {
          formDataToSend.append(key, value.toString());
        }
      });

      // Append remove flags
      if (removeProfileImage) {
        formDataToSend.append("removeProfileImage", "true");
      }
      if (removeDocumentImage) {
        formDataToSend.append("removeDocumentImage", "true");
      }

      // Append files if they exist
      if (formData.ProfileImage) {
        formDataToSend.append("profile", formData.ProfileImage);
      }
      if (formData.DocumentImage) {
        formDataToSend.append("document", formData.DocumentImage);
      }

      // Update courses
      await updateStudentCourses();

      // Update student details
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
      // Remove courses that are no longer selected
      const coursesToRemove = assignedCourses
        .filter(course => !selectedCourses.includes(course.CourseId))
        .map(course => course.CourseId);

      // Add new courses
      const coursesToAdd = selectedCourses
        .filter(courseId => !assignedCourses.some(c => c.CourseId === courseId));

      // Remove courses
      for (const courseId of coursesToRemove) {
        await fetch(`/api/admin/table/LinkStudentCourse`, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            StudentId: student.StudentId,
            CourseId: courseId,
          }),
        });
      }

      // Add courses
      for (const courseId of coursesToAdd) {
        await fetch("/api/admin/student/assign-course", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            studentId: student.StudentId,
            courseId: courseId,
          }),
        });
      }
    } catch (error) {
      console.error("Error updating courses:", error);
      throw error;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex justify-between items-center z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Update Student Profile</h2>
            <p className="text-gray-600">Edit student details and course assignments</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* File Upload Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <User size={18} /> Profile Image
                </h3>
                {formData.ProfileImage && (
                  <button
                    type="button"
                    onClick={() => clearNewUpload("profile")}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Clear new upload
                  </button>
                )}
              </div>
              
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
                <input
                  type="file"
                  ref={profileFileRef}
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, "profile")}
                  className="hidden"
                  id="profile-update-upload"
                />
                
                {profilePreview ? (
                  <div className="relative">
                    <div className="relative w-48 h-48 mx-auto">
                      <img
                        src={`${process.env.NEXT_PUBLIC_API_URL}${profilePreview}`}
                        alt="Profile preview"

                        className="object-cover rounded-lg"
                      />
                    </div>
                    <div className="absolute top-2 right-2 flex gap-1">
                      {formData.ProfileImage ? (
                        <button
                          type="button"
                          onClick={() => clearNewUpload("profile")}
                          className="bg-yellow-500 text-white p-1 rounded-full hover:bg-yellow-600"
                          title="Clear new upload"
                        >
                          <X size={16} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => removeFile("profile")}
                          className="bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                          title="Remove profile image"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label htmlFor="profile-update-upload" className="cursor-pointer">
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
              
              {removeProfileImage && (
                <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                  Profile image will be removed when you save changes.
                </div>
              )}
            </div>

            {/* Document Upload */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <FileText size={18} /> Documents
                </h3>
                {formData.DocumentImage && (
                  <button
                    type="button"
                    onClick={() => clearNewUpload("document")}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Clear new upload
                  </button>
                )}
              </div>
              
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
                <input
                  type="file"
                  ref={documentFileRef}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  onChange={(e) => handleFileChange(e, "document")}
                  className="hidden"
                  id="document-update-upload"
                />
                
                {documentPreview ? (
                  <div className="relative">
                    {documentPreview.startsWith("data:image") || documentPreview === "document" ? (
                      documentPreview === "document" ? (
                        <div className="py-8">
                          <FileText className="mx-auto h-12 w-12 text-gray-400" />
                          <p className="mt-2 text-sm text-gray-600">New document uploaded</p>
                          <p className="text-xs text-gray-500">
                            {formData.DocumentImage?.name}
                          </p>
                        </div>
                      ) : (
                        <div className="relative w-48 h-48 mx-auto">
                          <img
                            src={`${process.env.NEXT_PUBLIC_API_URL}${documentPreview}`}
                            alt="Document preview"
                            className="object-cover rounded-lg"
                          />
                        </div>
                      )
                    ) : (
                      <div className="relative w-48 h-48 mx-auto">
                        <img
                          src={`${process.env.NEXT_PUBLIC_BACKEND_URL}${documentPreview}`}
                          alt="Document preview"
                          className="object-cover rounded-lg"
                        />
                      </div>
                    )}
                    <div className="absolute top-2 right-2 flex gap-1">
                      {formData.DocumentImage ? (
                        <button
                          type="button"
                          onClick={() => clearNewUpload("document")}
                          className="bg-yellow-500 text-white p-1 rounded-full hover:bg-yellow-600"
                          title="Clear new upload"
                        >
                          <X size={16} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => removeFile("document")}
                          className="bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                          title="Remove document"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label htmlFor="document-update-upload" className="cursor-pointer">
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
              
              {removeDocumentImage && (
                <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                  Document will be removed when you save changes.
                </div>
              )}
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
                        Currently assigned: {assignedCourses.some(c => c.CourseId === course.CourseId) ? "Yes" : "No"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {selectedCourses.length > 0 && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-700">
                  {selectedCourses.length} course(s) selected
                </p>
              </div>
            )}
          </div> */}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Personal Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 border-b pb-2">Personal Information</h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Registration Number
                </label>
                <input
                  type="text"
                  value={student.RegistrationNumber}
                  disabled
                  className="w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg"
                />
              </div>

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
                  Mother's Name
                </label>
                <input
                  type="text"
                  name="MothersName"
                  value={formData.MothersName}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
            </div>

            {/* Education & Other Info */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 border-b pb-2">Education & Other Info</h3>
              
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
          </div>

          {/* Form Actions */}
          <div className="flex justify-end gap-4 pt-6 border-t">
            <button
              type="button"
              onClick={onClose}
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
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Updating...
                </>
              ) : (
                <>
                  <Save size={16} />
                  Update Student
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}