"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  ArrowLeft,
  Save,
  Loader2,
  Search,
  User,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";

interface User {
  UserId: number;
  UserName: string;
  UserTypeId: number;
  EmployeeId: number | null;
  StudentId: number | null;
  StudentRegNo: string | null;
  TeacherName: string | null;
  Password: string;
}

export default function ChangePasswordPage() {
  const router = useRouter();
  
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (searchTerm.length >= 3) {
      searchUsers();
    } else {
      setUsers([]);
    }
  }, [searchTerm]);

  const searchUsers = async () => {
    setSearching(true);
    try {
      const response = await fetch(`/api/admin/users/search?query=${encodeURIComponent(searchTerm)}`);
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      } else {
        toast.error("Failed to search users");
        setUsers([]);
      }
    } catch (error) {
      console.error("Error searching users:", error);
      toast.error("Failed to search users");
      setUsers([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectUser = (user: User) => {
    setSelectedUser(user);
    setSearchTerm("");
    setUsers([]);
    setPasswordData({
      newPassword: "",
      confirmPassword: "",
    });
  };

  const generateStrongPassword = () => {
    const length = 12;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    setPasswordData({
      newPassword: password,
      confirmPassword: password,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUser) {
      toast.warn("Please select a user");
      return;
    }

    if (!passwordData.newPassword) {
      toast.warn("Please enter a new password");
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (passwordData.newPassword.length < 8) {
      toast.error("Password must be at least 8 characters long");
      return;
    }

    setLoading(true);

    try {
const response = await fetch(
  `/api/admin/users/reset-password/${selectedUser.UserId}`,
  {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ newPassword: passwordData.newPassword }),
  }
);


      const data = await response.json();

      if (response.ok) {
        toast.success("Password reset successfully!");
        setPasswordData({
          newPassword: "",
          confirmPassword: "",
        });
        setSelectedUser(null);
      } else {
        toast.error(`Error: ${data.message || "Failed to reset password"}`);
      }
    } catch (error) {
      console.error("Error resetting password:", error);
      toast.error("Failed to reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <ToastContainer position="top-right" autoClose={5000} />
      
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft size={16} /> Back to Settings
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Change User Password</h1>
        <p className="text-gray-600">Reset passwords for students and teachers</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* User Search */}
        <div>
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Search size={18} /> Search User
          </h2>
          
          <div className="relative mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by username, registration number, or name"
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              {searching && (
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  <Loader2 size={20} className="animate-spin text-gray-400" />
                </div>
              )}
            </div>
            
            {searchTerm && users.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                {users.map((user) => (
                  <div
                    key={user.UserId}
                    onClick={() => handleSelectUser(user)}
                    className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">
                          {user.StudentRegNo || user.TeacherName || user.UserName}
                        </p>
                        <p className="text-sm text-gray-600">
                          Username: {user.UserName} • 
                          Type: {user.UserTypeId === 2 ? "Teacher" : user.UserTypeId === 3 ? "Student" : "Admin"}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                          {user.UserTypeId === 2 ? "Teacher" : user.UserTypeId === 3 ? "Student" : "Admin"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Selected User Info */}
        {selectedUser && (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <User size={20} className="text-blue-600" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">
                    {selectedUser.StudentRegNo || selectedUser.TeacherName || selectedUser.UserName}
                  </h3>
                  <p className="text-sm text-gray-600">
                    Username: {selectedUser.UserName} • 
                    User ID: {selectedUser.UserId}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className={`inline-block px-3 py-1 text-sm font-medium rounded-full ${
                  selectedUser.UserTypeId === 2 
                    ? "bg-green-100 text-green-800" 
                    : selectedUser.UserTypeId === 3 
                    ? "bg-purple-100 text-purple-800"
                    : "bg-red-100 text-red-800"
                }`}>
                  {selectedUser.UserTypeId === 2 ? "Teacher" : selectedUser.UserTypeId === 3 ? "Student" : "Admin"}
                </span>
              </div>
            </div>
            <div className="text-sm text-gray-600">
              <p>
                {selectedUser.StudentId ? `Student ID: ${selectedUser.StudentId}` : ""}
                {selectedUser.EmployeeId ? `Employee ID: ${selectedUser.EmployeeId}` : ""}
              </p>
            </div>
          </div>
        )}

        {/* Password Form */}
        {selectedUser && (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Lock size={18} /> Set New Password
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    New Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={passwordData.newPassword}
                      onChange={(e) => setPasswordData({...passwordData, newPassword: e.target.value})}
                      className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <button
                  type="button"
                  onClick={generateStrongPassword}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Generate Strong Password
                </button>
                <p className="text-sm text-gray-600">
                  Password must be at least 8 characters long
                </p>
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h4 className="font-medium text-yellow-800 mb-2">Important:</h4>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• The user will be forced to login with the new password immediately</li>
                <li>• Previous sessions will be invalidated</li>
                <li>• Make sure to communicate the new password securely</li>
                <li>• Password changes are logged for security audit</li>
              </ul>
            </div>

            <div className="flex justify-end gap-4 pt-6 border-t">
              <button
                type="button"
                onClick={() => {
                  setSelectedUser(null);
                  setPasswordData({
                    newPassword: "",
                    confirmPassword: "",
                  });
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                disabled={loading}
              >
                Clear Selection
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Resetting Password...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Reset Password
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {!selectedUser && (
          <div className="text-center py-12">
            <Lock size={48} className="mx-auto text-gray-400 mb-4" />
            <p className="text-gray-600">Search and select a user to reset their password</p>
            <p className="text-sm text-gray-500 mt-2">
              You can search by username, registration number, or name
            </p>
          </div>
        )}
      </div>
    </div>
  );
}