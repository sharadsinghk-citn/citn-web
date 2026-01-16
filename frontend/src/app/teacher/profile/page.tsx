"use client";

import { useEffect, useState } from "react";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  IdCard,
  Briefcase,
  Building,
  Edit,
  Loader2,
} from "lucide-react";

interface TeacherProfile {
  EmployeeId: number;
  EmployeeFirstName: string;
  EmployeeLastName?: string;
  EmailId?: string;
  MobileNo?: string;
  Gender?: string;
  Dob?: string;
  Address?: string;
  ProfileImage?: string;
  Designation?: string;
  Department?: string;
  CreatedOn?: string;
}

export default function TeacherProfilePage() {
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetch("/api/teacher/profile", { cache: "no-store" })
      .then(res => res.json())
      .then(data => setProfile(data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-12">
        <User className="h-12 w-12 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-500">Profile not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>
        <button
          onClick={() => setEditing(!editing)}
          className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-2"
        >
          <Edit size={16} />
          {editing ? "Cancel Editing" : "Edit Profile"}
        </button>
      </div>

      {/* Profile Header Card */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Profile Image */}
          <div className="relative">
            <div className="h-32 w-32 rounded-full bg-blue-100 overflow-hidden flex items-center justify-center">
              {profile.ProfileImage ? (
                <img
                  src={profile.ProfileImage}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-16 w-16 text-blue-600" />
              )}
            </div>
            {editing && (
              <button className="absolute bottom-0 right-0 p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700">
                <Edit size={16} />
              </button>
            )}
          </div>

          {/* Basic Info */}
          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-2xl font-bold text-gray-900">
              {profile.EmployeeFirstName} {profile.EmployeeLastName}
            </h2>
            
            <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-600 mt-2">
              <IdCard className="h-4 w-4" />
              <span>Employee ID: {profile.EmployeeId}</span>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              {profile.Designation && (
                <div className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg flex items-center gap-2">
                  <Briefcase className="h-4 w-4" />
                  <span className="text-sm font-medium">{profile.Designation}</span>
                </div>
              )}
              
              {profile.Department && (
                <div className="px-3 py-1.5 bg-green-50 text-green-700 rounded-lg flex items-center gap-2">
                  <Building className="h-4 w-4" />
                  <span className="text-sm font-medium">{profile.Department}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Personal Information Card */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">
          Personal Information
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <InfoField
            icon={Mail}
            label="Email Address"
            value={profile.EmailId}
            editing={editing}
          />
          
          <InfoField
            icon={Phone}
            label="Mobile Number"
            value={profile.MobileNo}
            editing={editing}
          />
          
          <InfoField
            icon={User}
            label="Gender"
            value={profile.Gender}
            editing={editing}
          />
          
          <InfoField
            icon={Calendar}
            label="Date of Birth"
            value={
              profile.Dob
                ? new Date(profile.Dob).toLocaleDateString()
                : undefined
            }
            editing={editing}
          />
          
          <InfoField
            icon={MapPin}
            label="Address"
            value={profile.Address}
            editing={editing}
            fullWidth
          />
          
          <InfoField
            icon={Calendar}
            label="Joined On"
            value={
              profile.CreatedOn
                ? new Date(profile.CreatedOn).toLocaleDateString()
                : undefined
            }
            editing={false}
          />
        </div>

        {editing && (
          <div className="mt-6 pt-6 border-t flex justify-end gap-3">
            <button
              onClick={() => setEditing(false)}
              className="px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              Save Changes
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function InfoField({
  icon: Icon,
  label,
  value,
  editing,
  fullWidth = false,
}: {
  icon: any;
  label: string;
  value?: string;
  editing: boolean;
  fullWidth?: boolean;
}) {
  if (!value) return null;

  return (
    <div className={`${fullWidth ? "md:col-span-2" : ""}`}>
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
        <Icon className="h-4 w-4" />
        <span>{label}</span>
      </div>
      {editing ? (
        <input
          type="text"
          defaultValue={value}
          className="w-full input-primary"
        />
      ) : (
        <p className="font-medium text-gray-900 bg-gray-50 rounded-lg px-3 py-2">
          {value}
        </p>
      )}
    </div>
  );
}