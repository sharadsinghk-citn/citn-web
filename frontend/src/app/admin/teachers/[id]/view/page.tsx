"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Image from "next/image";
import {
  ArrowLeft,
  Edit,
  Download,
  Eye,
  Mail,
  Phone,
  MapPin,
  User,
  Briefcase,
  Calendar,
  FileText,
  UserCircle,
  Building,
  Award,
  Clock,
  CheckCircle,
  XCircle,
} from "lucide-react";
import UpdateTeacherPopup from "@/components/admin/UpdateTeacherPopup";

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
  Status: string;
  Active: boolean;
  Courses: Array<{
    CourseId: number;
    CourseName: string;
    BatchName: string;
  }>;
}

export default function ViewTeacherProfile() {
  const router = useRouter();
  const params = useParams();
  const teacherId = params.id as string;

  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showUpdatePopup, setShowUpdatePopup] = useState(false);

  useEffect(() => {
    if (teacherId) {
      fetchTeacherProfile();
    }
  }, [teacherId]);

  const fetchTeacherProfile = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/teachers/${teacherId}`);
      
      if (response.ok) {
        const data = await response.json();
        setTeacher(data);
      } else {
        toast.error("Failed to load teacher profile");
        router.push("/admin/teachers");
      }
    } catch (error) {
      console.error("Error fetching teacher profile:", error);
      toast.error("Error loading teacher profile");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadDocument = async () => {
    if (!teacher?.DocumentImage) {
      toast.warning("No document available for download");
      return;
    }

    try {
      const response = await fetch(teacher.DocumentImage);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `teacher_document_${teacher.EmpCode}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading document:", error);
      toast.error("Failed to download document");
    }
  };

  const handleUpdateSuccess = () => {
    fetchTeacherProfile();
    toast.success("Teacher updated successfully");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!teacher) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">Teacher not found</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      <ToastContainer position="top-right" autoClose={5000} />

      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => router.push("/admin/teachers")}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft size={16} /> Back to Teachers
        </button>
        
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Teacher Profile</h1>
            <p className="text-gray-600">View and manage teacher details</p>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={() => setShowUpdatePopup(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Edit size={16} />
              Edit Profile
            </button>
            
            {teacher.DocumentImage && (
              <button
                onClick={handleDownloadDocument}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                <Download size={16} />
                Download Document
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Profile Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Profile & Basic Info */}
        <div className="space-y-6">
          {/* Profile Card */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex flex-col items-center">
              <div className="relative w-48 h-48 rounded-full overflow-hidden border-4 border-white shadow-lg mb-4">
                {teacher.ProfileImage ? (
                  <Image
                    src={teacher.ProfileImage}
                    alt={teacher.EmployeeName}
                    fill
                    className="object-cover"
                    unoptimized  
                  />
                ) : (
                  <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                    <UserCircle className="h-24 w-24 text-gray-400" />
                  </div>
                )}
                
                <div className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium ${
                  teacher.Active 
                    ? "bg-green-100 text-green-800" 
                    : "bg-red-100 text-red-800"
                }`}>
                  {teacher.Active ? "Active" : "Inactive"}
                </div>
              </div>
              
              <h2 className="text-xl font-bold text-gray-900">{teacher.EmployeeName}</h2>
              <p className="text-gray-600">{teacher.PostType}</p>
              <p className="text-sm text-gray-500 mt-1">{teacher.EmpCode}</p>
              
              <div className="flex gap-4 mt-4">
                <div className="text-center">
                  <p className="text-sm text-gray-600">Experience</p>
                  <p className="font-semibold">{teacher.TotalExperience || "N/A"}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-600">Salary</p>
                  <p className="font-semibold">₹{teacher.Salary.toLocaleString()}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Info Card */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="font-semibold text-gray-900 border-b pb-2 mb-4 flex items-center gap-2">
              <Phone size={18} /> Contact Information
            </h3>
            
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Mail className="text-gray-400" size={18} />
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <a href={`mailto:${teacher.EmailId}`} className="text-blue-600 hover:underline">
                    {teacher.EmailId}
                  </a>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <Phone className="text-gray-400" size={18} />
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <a href={`tel:${teacher.MobileNo}`} className="text-gray-900">
                    {teacher.MobileNo}
                  </a>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <MapPin className="text-gray-400 mt-1" size={18} />
                <div>
                  <p className="text-sm text-gray-600">Present Address</p>
                  <p className="text-gray-900">{teacher.PresentAddress}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Detailed Information */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Information Card */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="font-semibold text-gray-900 border-b pb-2 mb-4 flex items-center gap-2">
              <User size={18} /> Personal Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InfoItem 
                label="Father's Name" 
                value={teacher.FathersName}
                icon={<User className="text-gray-400" size={16} />}
              />
              
              <InfoItem 
                label="Gender" 
                value={teacher.Gender}
                icon={<User className="text-gray-400" size={16} />}
              />
              
              <InfoItem 
                label="Marital Status" 
                value={teacher.Married ? "Married" : "Single"}
                icon={<User className="text-gray-400" size={16} />}
              />
              
              <InfoItem 
                label="Date of Joining" 
                value={new Date(teacher.DOJ).toLocaleDateString()}
                icon={<Calendar className="text-gray-400" size={16} />}
              />
              
              <InfoItem 
                label="Education Qualification" 
                value={teacher.EducationQualification || "N/A"}
                icon={<Award className="text-gray-400" size={16} />}
              />
              
              <InfoItem 
                label="Professional Qualification" 
                value={teacher.ProfessionalQualification || "N/A"}
                icon={<Award className="text-gray-400" size={16} />}
              />
              
              <InfoItem 
                label="Last Working Place" 
                value={teacher.LastWorkingPlace || "N/A"}
                icon={<Building className="text-gray-400" size={16} />}
              />
              
              <InfoItem 
                label="Reference By" 
                value={teacher.ReferenceBy || "N/A"}
                icon={<User className="text-gray-400" size={16} />}
              />
            </div>
          </div>

          {/* Permanent Address Card */}
          {teacher.PermanentAddress && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold text-gray-900 border-b pb-2 mb-4 flex items-center gap-2">
                <MapPin size={18} /> Permanent Address
              </h3>
              <p className="text-gray-700">{teacher.PermanentAddress}</p>
            </div>
          )}

          {/* Assigned Courses Card */}
          {teacher.Courses && teacher.Courses.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold text-gray-900 border-b pb-2 mb-4 flex items-center gap-2">
                <Briefcase size={18} /> Assigned Courses
              </h3>
              
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Course
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Batch
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {teacher.Courses.map((course) => (
                      <tr key={course.CourseId}>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-medium text-gray-900">{course.CourseName}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-gray-600">{course.BatchName}</span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Document Preview Card */}
          {teacher.DocumentImage && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold text-gray-900 border-b pb-2 mb-4 flex items-center gap-2">
                <FileText size={18} /> Documents
              </h3>
              
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="text-gray-400" size={24} />
                    <div>
                      <p className="font-medium">Teacher Document</p>
                      <p className="text-sm text-gray-500">
                        {teacher.DocumentImage.split('/').pop()}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => window.open(teacher.DocumentImage!, '_blank')}
                      className="flex items-center gap-2 px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
                    >
                      <Eye size={14} />
                      View
                    </button>
                    <button
                      onClick={handleDownloadDocument}
                      className="flex items-center gap-2 px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      <Download size={14} />
                      Download
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Update Teacher Popup */}
      {showUpdatePopup && (
        <UpdateTeacherPopup
          teacher={teacher}
          onClose={() => setShowUpdatePopup(false)}
          onSuccess={handleUpdateSuccess}
        />
      )}
    </div>
  );
}

// Helper component for info items
function InfoItem({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-1">{icon}</div>
      <div>
        <p className="text-sm text-gray-600">{label}</p>
        <p className="font-medium text-gray-900">{value}</p>
      </div>
    </div>
  );
}