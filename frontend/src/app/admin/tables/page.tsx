"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  Table,
  Key,
  Unlock,
  Search,
  ChevronRight,
  Eye,
  Edit,
  Users,
  BookOpen,
  FileText,
  Settings,
  Calendar,
} from "lucide-react";
import { toast } from "react-hot-toast";

/* =========================
   Types
========================= */

type TableMeta = {
  table_name: string;
  schema_name?: string;
  primary_key?: string;
  has_active_column?: boolean;
  has_primary_key?: boolean;
};

type TablesResponse = {
  masterTables?: TableMeta[];
  otherTables?: TableMeta[];
  totalTables?: number;
};

/* =========================
   Icons map
========================= */

const TABLE_ICONS: Record<string, any> = {
  MasterCourse: BookOpen,
  MasterExam: FileText,
  MasterGrade: Settings,
  MasterHoliday: Calendar,
  MasterInstallmentOption: Settings,
  MasterItems: FileText,
  MasterLeaveType: Calendar,
  MasterPostType: Users,
  MasterTimeTable: Calendar,
  MasterUserType: Users,
  MasterDesignation: Users,
  MasterEmployeeType: Users,
  StudentInitialCode: Users,
  Student: Users,
  Employee: Users,
  User: Users,
  Course: BookOpen,
  default: Table,
};

/* =========================
   Component
========================= */

export default function TablesDashboard() {
  const router = useRouter();

  const [tables, setTables] = useState<TablesResponse>({
    masterTables: [],
    otherTables: [],
    totalTables: 0,
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | "master" | "other"
  >("all");

  /* =========================
     Fetch tables
  ========================= */

  const fetchTables = async () => {
    try {
      setLoading(true);

      const res = await fetch("/api/admin/tables/manage");
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.message || "Failed to load tables");
      }

      setTables({
        masterTables: Array.isArray(json?.masterTables)
          ? json.masterTables
          : [],
        otherTables: Array.isArray(json?.otherTables)
          ? json.otherTables
          : [],
        totalTables:
          json?.totalTables ??
          (json?.masterTables?.length || 0) +
            (json?.otherTables?.length || 0),
      });
    } catch (err: any) {
      toast.error(err?.message || "Failed to fetch tables");
      setTables({ masterTables: [], otherTables: [], totalTables: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTables();
  }, []);

  /* =========================
     Helpers
  ========================= */

  const getTableIcon = (tableName: string) => {
    const match = Object.keys(TABLE_ICONS).find((key) =>
      tableName.includes(key)
    );
    const Icon = TABLE_ICONS[match || "default"];
    return <Icon className="h-5 w-5" />;
  };

  const filteredTables = useMemo(() => {
    const filter = (list: TableMeta[] = []) =>
      list.filter((t) =>
        t.table_name.toLowerCase().includes(searchTerm.toLowerCase())
      );

    return {
      masterTables: filter(tables.masterTables),
      otherTables: filter(tables.otherTables),
    };
  }, [tables, searchTerm]);

  const handleTableClick = (tableName: string) => {
    router.push(`/admin/tables/${tableName}`);
  };

  /* =========================
     Loading
  ========================= */

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  /* =========================
     Render
  ========================= */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Table Management</h1>
        <p className="text-gray-600">
          Manage {tables.totalTables ?? 0} database tables
        </p>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search tables..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex gap-2">
          {["all", "master", "other"].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat as any)}
              className={`px-4 py-2 rounded-lg ${
                selectedCategory === cat
                  ? "bg-blue-100 text-blue-700"
                  : "border hover:bg-gray-50"
              }`}
            >
              {cat === "all"
                ? "All Tables"
                : cat === "master"
                ? "Master Tables"
                : "Other Tables"}
            </button>
          ))}
        </div>
      </div>

      {/* Master Tables */}
      {(selectedCategory === "all" || selectedCategory === "master") && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Database className="h-5 w-5" />
            Master Tables ({filteredTables.masterTables.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTables.masterTables.map((table) => (
              <div
                key={table.table_name}
                onClick={() => handleTableClick(table.table_name)}
                className="bg-white border rounded-xl p-5 cursor-pointer hover:border-blue-300 hover:shadow-sm"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
                    {getTableIcon(table.table_name)}
                  </div>
                  <div>
                    <h3 className="font-semibold">{table.table_name}</h3>
                    <div className="flex gap-3 text-xs text-gray-500 mt-1">
                      {table.primary_key && (
                        <span className="flex items-center gap-1">
                          <Key className="h-3 w-3" />
                          PK
                        </span>
                      )}
                      {table.has_active_column && (
                        <span className="flex items-center gap-1">
                          <Unlock className="h-3 w-3" />
                          Soft delete
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1">
                  View Data
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Other Tables */}
      {(selectedCategory === "all" || selectedCategory === "other") && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Table className="h-5 w-5" />
            Other Tables ({filteredTables.otherTables.length})
          </h2>

          <div className="bg-white border rounded-xl overflow-hidden">
            <table className="min-w-full divide-y">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                    Table
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                    Primary Key
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                    Features
                  </th>
                  <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredTables.otherTables.map((table) => (
                  <tr key={table.table_name} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-gray-100 rounded-lg">
                          {getTableIcon(table.table_name)}
                        </div>
                        <div>
                          <div className="font-medium">
                            {table.table_name}
                          </div>
                          <div className="text-sm text-gray-500">
                            {table.schema_name || "dbo"}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      {table.primary_key ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs">
                          <Key className="h-3 w-3" />
                          {table.primary_key}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-sm">No PK</span>
                      )}
                    </td>

                    <td className="px-6 py-4">
                      {table.has_active_column && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                          <Unlock className="h-3 w-3" />
                          Soft delete
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            handleTableClick(table.table_name)
                          }
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() =>
                            handleTableClick(table.table_name)
                          }
                          className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
