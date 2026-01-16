"use client";

import { useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { X, Save, Upload, Eye, User, FileText, Trash2 } from "lucide-react";
import Image from "next/image";

interface TeacherProfile {
  EmployeeId: number;
  EmpCode: string;
  EmployeeName: string;
  DOJ: string;
  FathersName: string;
  Gender: string;
  PostType: string;
  Salary: number;
  Married: boolean;
  PresentAddress: string;
  PermanentAddress: string;
  MobileNo: string;
  EmailId: string;
  EducationQualification: string;
  ProfessionalQualification: string;
  TotalExperience: string;
  ReferenceBy: string;
  LastWorkingPlace: string;
  ProfileImage: string | null;
  DocumentImage: string | null;
  Active: boolean;
}

interface UpdateTeacherPopupProps {
  teacher: TeacherProfile;
  onClose: () => void;
  onSuccess: () => void;
}

export default function UpdateTeacherPopup({ teacher, onClose, onSuccess }: UpdateTeacherPopupProps) {
  const [loading, setLoading] = useState(false);
  const [profilePreview, setProfilePreview] = useState<string | null>(teacher.ProfileImage);
  const [documentPreview, setDocumentPreview] = useState<string | null>(teacher.DocumentImage);
  const [removeProfileImage, setRemoveProfileImage] = useState(false);
  const [removeDocumentImage, setRemoveDocumentImage] = useState(false);
  
  const profileFileRef = useRef<HTMLInputElement>(null);
  const documentFileRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    EmployeeName: teacher.EmployeeName,
    PostTypeId: "",
    DOJ: teacher.DOJ.split('T')[0],
    FathersName: teacher.FathersName,
    Gender: teacher.Gender,
    Salary: teacher.Salary.toString(),
    Married: teacher.Married ? "1" : "0",
    PresentAddress: teacher.PresentAddress,
    PermanentAddress: teacher.PermanentAddress || "",
    MobileNo: teacher.MobileNo,
    EmailId: teacher.EmailId,
    EducationQualification: teacher.EducationQualification || "",
    ProfessionalQualification: teacher.ProfessionalQualification || "",
    TotalExperience: teacher.TotalExperience || "",
    ReferenceBy: teacher.ReferenceBy || "",
    LastWorkingPlace: teacher.LastWorkingPlace || "",
    Active: teacher.Active ? "1" : "0",
    ProfileImage: null as File | null,
    DocumentImage: null as File | null,
  });

  // Map PostType to ID
  useEffect(() => {
    const postTypeMap: Record<string, string> = {
      "Principal": "1",
      "Head of Department": "2",
      "Senior Teacher": "3",
      "Teacher": "4",
      "Assistant Teacher": "5",
    };
    setFormData(prev => ({
      ...prev,
      PostTypeId: postTypeMap[teacher.PostType] || "4"
    }));
  }, [teacher.PostType]);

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
      setRemoveProfileImage(false); // Reset remove flag when uploading new image
      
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
      setRemoveDocumentImage(false); // Reset remove flag when uploading new document
      
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setDocumentPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        // For non-image files (PDF, DOC, etc.)
        setDocumentPreview("document");
      }
    }
  };

  const removeFile = (type: "profile" | "document") => {
    if (type === "profile") {
      // Clear the file input
      if (profileFileRef.current) profileFileRef.current.value = "";
      
      // Reset form data for profile image
      setFormData(prev => ({ ...prev, ProfileImage: null }));
      
      // Mark that we want to remove the existing profile image
      if (teacher.ProfileImage) {
        setRemoveProfileImage(true);
      }
      
      // Clear preview
      setProfilePreview(null);
      
      toast.info("Profile image will be removed on save");
    } else {
      // Clear the file input
      if (documentFileRef.current) documentFileRef.current.value = "";
      
      // Reset form data for document
      setFormData(prev => ({ ...prev, DocumentImage: null }));
      
      // Mark that we want to remove the existing document
      if (teacher.DocumentImage) {
        setRemoveDocumentImage(true);
      }
      
      // Clear preview
      setDocumentPreview(null);
      
      toast.info("Document will be removed on save");
    }
  };

  // Function to clear new upload (revert to original)
  const clearNewUpload = (type: "profile" | "document") => {
    if (type === "profile") {
      // Only clear if there's an uploaded file
      if (formData.ProfileImage) {
        setFormData(prev => ({ ...prev, ProfileImage: null }));
        setProfilePreview(teacher.ProfileImage); // Revert to original
        if (profileFileRef.current) profileFileRef.current.value = "";
      }
    } else {
      // Only clear if there's an uploaded file
      if (formData.DocumentImage) {
        setFormData(prev => ({ ...prev, DocumentImage: null }));
        setDocumentPreview(teacher.DocumentImage); // Revert to original
        if (documentFileRef.current) documentFileRef.current.value = "";
      }
    }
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

      const response = await fetch(`/api/admin/teachers/${teacher.EmployeeId}`, {
        method: "PUT",
        body: formDataToSend,
      });

      const data = await response.json();

      if (response.ok) {
        toast.success("Teacher updated successfully");
        onSuccess();
        onClose();
      } else {
        toast.error(`Error: ${data.message || "Failed to update teacher"}`);
      }
    } catch (error) {
      console.error("Error updating teacher:", error);
      toast.error("Failed to update teacher. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex justify-between items-center z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Update Teacher Profile</h2>
            <p className="text-gray-600">Edit teacher details</p>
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
                        // Button for new upload - clear it
                        <button
                          type="button"
                          onClick={() => clearNewUpload("profile")}
                          className="bg-yellow-500 text-white p-1 rounded-full hover:bg-yellow-600"
                          title="Clear new upload"
                        >
                          <X size={16} />
                        </button>
                      ) : (
                        // Button for existing image - remove it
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
              
              {/* Remove image status */}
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
                          src={`${process.env.NEXT_PUBLIC_API_URL}${documentPreview}`}
                          alt="Document preview"
                          className="object-cover rounded-lg"
                        />
                      </div>
                    )}
                    <div className="absolute top-2 right-2 flex gap-1">
                      {formData.DocumentImage ? (
                        // Button for new upload - clear it
                        <button
                          type="button"
                          onClick={() => clearNewUpload("document")}
                          className="bg-yellow-500 text-white p-1 rounded-full hover:bg-yellow-600"
                          title="Clear new upload"
                        >
                          <X size={16} />
                        </button>
                      ) : (
                        // Button for existing document - remove it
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
              
              {/* Remove document status */}
              {removeDocumentImage && (
                <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                  Document will be removed when you save changes.
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 border-b pb-2">Basic Information</h3>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Employee Code
                </label>
                <input
                  type="text"
                  value={teacher.EmpCode}
                  disabled
                  className="w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg"
                />
              </div>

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
                  step="0.01"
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
                />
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
                  Update Teacher
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}