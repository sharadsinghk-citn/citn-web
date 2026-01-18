"use client";

import { useEffect, useState } from "react";
import { UserPlus, Edit, Trash2, User, Shield, GraduationCap, Eye, EyeOff } from "lucide-react";
import AddUserModal from "@/components/admin/AddUser";
import { toast } from "react-toastify";
import 'react-toastify/dist/ReactToastify.css';
import ConfirmationModal from "@/components/admin/ConfirmationModal";

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSoftDeleteModal, setShowSoftDeleteModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // 🔐 assume admin for now (or read from auth context)
  const isAdmin = true;

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error("Failed to fetch users");
      const data = await res.json();
      setUsers(data);
    } catch (error) {
      toast.error("Failed to load users");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSoftDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/users/soft-delete/${id}`, { 
        method: "PUT" 
      });
      if (!res.ok) throw new Error("Failed to deactivate user");
      
      toast.success("User deactivated successfully");
      setShowSoftDeleteModal(false);
      load();
    } catch (error) {
      toast.error("Failed to deactivate user");
      console.error(error);
    }
  };

  const handleHardDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/users/hard-delete/${id}`, { 
        method: "DELETE" 
      });
      if (!res.ok) throw new Error("Failed to delete user");
      
      toast.success("User permanently deleted");
      setShowDeleteModal(false);
      load();
    } catch (error) {
      toast.error("Failed to delete user");
      console.error(error);
    }
  };

  const getRoleIcon = (userTypeId: number) => {
    switch(userTypeId) {
      case 1: return <Shield className="w-4 h-4 text-purple-600" />;
      case 2: return <GraduationCap className="w-4 h-4 text-blue-600" />;
      default: return <User className="w-4 h-4 text-green-600" />;
    }
  };

  const getRoleText = (userTypeId: number) => {
    switch(userTypeId) {
      case 1: return "Admin";
      case 2: return "Teacher";
      default: return "Student";
    }
  };

  const getStatusBadge = (active: boolean) => {
    return active ? (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
        <Eye className="w-3 h-3 mr-1" /> Active
      </span>
    ) : (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
        <EyeOff className="w-3 h-3 mr-1" /> Inactive
      </span>
    );
  };

  const handleActivateUser = async (id: number) => {
  try {
    const res = await fetch(`/api/admin/users/activate/${id}`, {
      method: "PUT",
    });

    if (!res.ok) throw new Error("Failed to activate user");

    toast.success("User activated successfully");
    load();
  } catch (error) {
    toast.error("Failed to activate user");
    console.error(error);
  }
};

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-600 mt-1">Manage all user accounts and permissions</p>
        </div>

        {isAdmin && (
         <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded"
          >
            <UserPlus size={16} /> Add User
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{users.length}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <User className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Active Users</p>
              <p className="text-2xl font-bold text-gray-900">
                {users.filter(u => u.Active).length}
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <Eye className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Admins</p>
              <p className="text-2xl font-bold text-gray-900">
                {users.filter(u => u.UserTypeId === 1).length}
              </p>
            </div>
            <div className="p-3 bg-purple-100 rounded-lg">
              <Shield className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-200">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left py-4 px-6 font-semibold text-gray-700">ID</th>
                  <th className="text-left py-4 px-6 font-semibold text-gray-700">User</th>
                  <th className="text-left py-4 px-6 font-semibold text-gray-700">Role</th>
                  <th className="text-left py-4 px-6 font-semibold text-gray-700">Status</th>
                  {isAdmin && (
                    <th className="text-left py-4 px-6 font-semibold text-gray-700">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map(u => (
                  <tr key={u.UserId} className="hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-6">
                      <span className="font-mono text-sm text-gray-500">#{u.UserId}</span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center">
                          <User className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{u.UserName}</p>
                          <p className="text-sm text-gray-500">{u.email || "No email provided"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        {getRoleIcon(u.UserTypeId)}
                        <span className="font-medium">{getRoleText(u.UserTypeId)}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      {getStatusBadge(u.Active)}
                    </td>
                    {isAdmin && (
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          {u.Active ? (
  <button
    onClick={() => {
      setSelectedUser(u);
      setShowSoftDeleteModal(true);
    }}
    className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors"
  >
    <EyeOff size={14} /> Deactivate
  </button>
) : (
  <button
    onClick={() => handleActivateUser(u.UserId)}
    className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded-lg transition-colors"
  >
    <Eye size={14} /> Activate
  </button>
)}

                          <button
                            onClick={() => {
                              setSelectedUser(u);
                              setShowDeleteModal(true);
                            }}
                            className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Empty State */}
      {users.length === 0 && !loading && (
        <div className="text-center py-12">
          <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
            <User className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No users found</h3>
          <p className="text-gray-600">Get started by adding your first user</p>
        </div>
      )}

      {/* Modals */}
      <AddUserModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={() => {
          load();
          toast.success("User added successfully");
        }}
      />

      {/* Confirmation Modals */}
      {showSoftDeleteModal && selectedUser && (
        <ConfirmationModal
          isOpen={showSoftDeleteModal}
          onClose={() => setShowSoftDeleteModal(false)}
          onConfirm={() => handleSoftDelete(selectedUser.UserId)}
          title="Deactivate User"
          message={`Are you sure you want to deactivate ${selectedUser.UserName}? This will make their account inactive.`}
          confirmText="Deactivate"
          cancelText="Cancel"
          variant="warning"
        />
      )}

      {showDeleteModal && selectedUser && (
        <ConfirmationModal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={() => handleHardDelete(selectedUser.UserId)}
          title="Delete User Permanently"
          message={`Are you sure you want to permanently delete ${selectedUser.UserName}? This action cannot be undone.`}
          confirmText="Delete Permanently"
          cancelText="Cancel"
          variant="danger"
        />
      )}
    </div>
  );
}