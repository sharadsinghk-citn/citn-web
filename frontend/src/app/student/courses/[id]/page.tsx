"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { 
  ArrowLeft, 
  BookOpen, 
  Calendar, 
  Download, 
  Eye, 
  FileText, 
  Filter, 
  Maximize2, 
  Minimize2, 
  Search, 
  Users, 
  Clock, 
  Award,
  BarChart3,
  MessageSquare,
  Star,
  ChevronDown,
  ChevronUp,
  Play,
  CheckCircle,
  XCircle,
  AlertCircle
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface CourseDetail {
  CourseId: number;
  CourseName: string;
  CourseCode: string;
  CourseDescription: string;
  InstructorName: string;
  InstructorId: number;
  StartDate: string;
  EndDate: string;
  Duration: string;
  Status: string;
  TotalStudents: number;
  AverageRating: number;
  Progress: number;
  TotalResources: number;
  TotalAssignments: number;
  CompletedAssignments: number;
}

interface CourseResource {
  id: string;
  name: string;
  type: 'pdf' | 'video' | 'doc' | 'ppt' | 'other';
  size: string;
  uploadedAt: string;
  description?: string;
  url: string;
}

interface Assignment {
  id: string;
  title: string;
  dueDate: string;
  status: 'pending' | 'submitted' | 'graded';
  score?: number;
  maxScore: number;
  submissionDate?: string;
  feedback?: string;
}

export default function CourseDetailPage() {
  const router = useRouter();
  const { id } = useParams();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [resources, setResources] = useState<CourseResource[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [resourceFilter, setResourceFilter] = useState("all");
  const [expandedResource, setExpandedResource] = useState<string | null>(null);

  useEffect(() => {
    fetchCourseDetails();
  }, [id]);

  const fetchCourseDetails = async () => {
  try {
    const [courseRes, resourcesRes, assignmentsRes] = await Promise.all([
      fetch(`/api/students/my/courses`, { credentials: "include" }),
      fetch(`/api/students/courses/resources`, { credentials: "include" }),
      fetch(`/api/students/courses/assignments`, { credentials: "include" })
    ]);

    if (courseRes.ok) {
      const courses = await courseRes.json();

      const selectedCourse = courses.find(
        (c: any) => String(c.CourseId) === String(id)
      );

      setCourse(selectedCourse ?? null);
    }

    if (resourcesRes.ok) {
  const data = await resourcesRes.json();

  const normalized = (data.resources ?? []).map((r: any) => {
    const ext = r.ResourceFile?.split(".").pop()?.toLowerCase();

    return {
      id: r.ResourceFile,
      name: r.ResourceFile,
      type: ["pdf", "doc", "ppt", "mp4"].includes(ext)
        ? ext === "mp4" ? "video" : ext
        : "other",
      size: "—",
      uploadedAt: new Date(r.UploadedOn).toLocaleDateString(),
      description: r.CourseName,
      url: `/uploads/course-resources/${r.ResourceFile}`
    };
  });

  setResources(normalized);
}

    if (assignmentsRes.ok) {
      const data = await assignmentsRes.json();
      setAssignments(data.assignments ?? []);
    }
  } catch (error) {
    console.error("Failed to fetch course details:", error);
  } finally {
    setLoading(false);
  }
};


  const filteredResources = useMemo(() => {
    let filtered = resources;
    
    if (resourceFilter !== "all") {
      filtered = filtered.filter(r => r.type === resourceFilter);
    }
    
    if (searchQuery) {
      filtered = filtered.filter(r => 
        r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    return filtered;
  }, [resources, resourceFilter, searchQuery]);

const getResourceIcon = (type?: string) => {
  switch (type) {
    case 'pdf': return <FileText className="h-5 w-5 text-red-500" />;
    case 'video': return <Play className="h-5 w-5 text-purple-500" />;
    case 'doc': return <FileText className="h-5 w-5 text-blue-500" />;
    case 'ppt': return <BarChart3 className="h-5 w-5 text-orange-500" />;
    default: return <FileText className="h-5 w-5 text-gray-500" />;
  }
};

  const getStatusBadge = (assignment: Assignment) => {
    switch (assignment.status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Pending</Badge>;
      case 'submitted':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Submitted</Badge>;
      case 'graded':
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Graded</Badge>;
    }
  };

  if (loading) {
    return <CourseDetailSkeleton />;
  }

  if (!course) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Course Not Found</h3>
            <p className="text-gray-600 mb-4">The course you're looking for doesn't exist or you don't have access.</p>
            <Button onClick={() => router.push("/student/courses")}>
              Back to Courses
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/student/courses")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{course.CourseName}</h1>
            <p className="text-gray-600">Course Code: {course.CourseCode}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <Badge className={cn(
            "px-3 py-1",
            course.Status === 'Active' 
              ? "bg-green-100 text-green-800 hover:bg-green-100"
              : "bg-blue-100 text-blue-800 hover:bg-blue-100"
          )}>
            {course.Status}
          </Badge>
          <Button variant="outline" size="sm" className="gap-2">
            <MessageSquare className="h-4 w-4" />
            Contact Instructor
          </Button>
        </div>
      </div>

      {/* Course Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Progress"
          value={`${course.Progress}%`}
          icon={BarChart3}
          color="blue"
          progress={course.Progress}
        />
        <StatCard
          title="Resources"
          value={String(course.TotalResources ?? 0)}
          icon={BookOpen}
          color="purple"
        />
        <StatCard
          title="Assignments"
          value={`${course.CompletedAssignments ?? 0}/${course.TotalAssignments ?? 0}`}
          icon={Award}
          color="green"
        />
        <StatCard
          title="Classmates"
          value={String(course.TotalResources ?? 0)}
          icon={Users}
          color="orange"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column - Course Info */}
        <div className="lg:col-span-2 space-y-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="resources">Resources</TabsTrigger>
              <TabsTrigger value="assignments">Assignments</TabsTrigger>
              <TabsTrigger value="discussion">Discussion</TabsTrigger>
            </TabsList>
            
            <TabsContent value="overview" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Course Description</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-700 leading-relaxed">
                    {course.CourseDescription || "No description available."}
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4 mt-6">
                    <DetailItem icon={Users} label="Instructor" value={course.InstructorName} />
                    <DetailItem icon={Calendar} label="Start Date" value={new Date(course.StartDate).toLocaleDateString()} />
                    <DetailItem icon={Clock} label="Duration" value={course.Duration} />
                    <DetailItem icon={Star} label="Course Rating" value={(course.AverageRating ?? 0).toFixed(1)} />
                  </div>
                </CardContent>
              </Card>

              {/* Progress Overview */}
              <Card>
                <CardHeader>
                  <CardTitle>Learning Progress</CardTitle>
                  <CardDescription>Track your progress through the course</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="font-medium">Overall Progress</span>
                        <span className="font-bold">{course.Progress}%</span>
                      </div>
                      <Progress value={course.Progress} className="h-3" />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Resources Viewed</span>
                          <span>12/{course.TotalResources}</span>
                        </div>
                        <Progress value={(12 / course.TotalResources) * 100} className="h-2" />
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Assignments Done</span>
                          <span>{course.CompletedAssignments}/{course.TotalAssignments}</span>
                        </div>
                        <Progress value={(course.CompletedAssignments / course.TotalAssignments) * 100} className="h-2" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="resources" className="space-y-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row gap-4 mb-6">
                    <div className="flex-1 relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search resources..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={resourceFilter} onValueChange={setResourceFilter}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Filter by type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="pdf">PDF</SelectItem>
                        <SelectItem value="video">Video</SelectItem>
                        <SelectItem value="doc">Document</SelectItem>
                        <SelectItem value="ppt">Presentation</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-3">
                    {filteredResources.map((resource) => (
                      <div
                        key={resource.id}
                        className="border rounded-lg overflow-hidden"
                      >
                        <div 
                          className="p-4 hover:bg-gray-50 cursor-pointer"
                          onClick={() => setExpandedResource(
                            expandedResource === resource.id ? null : resource.id
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-gray-100 rounded-lg">
                                {getResourceIcon(resource.type)}
                              </div>
                              <div>
                                <p className="font-medium text-gray-900">{resource.name}</p>
                                <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                                  <span className="flex items-center gap-1">
                                    <FileText className="h-3 w-3" />
                                  {(resource.type ?? "file").toUpperCase()}
                                  </span>
                                  <span>•</span>
                                  <span>{resource.size}</span>
                                  <span>•</span>
                                  <span>{resource.uploadedAt}</span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  window.open(resource.url, '_blank');
                                }}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const link = document.createElement('a');
                                  link.href = resource.url;
                                  link.download = resource.name;
                                  link.click();
                                }}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              {expandedResource === resource.id ? (
                                <ChevronUp className="h-5 w-5 text-gray-400" />
                              ) : (
                                <ChevronDown className="h-5 w-5 text-gray-400" />
                              )}
                            </div>
                          </div>
                        </div>
                        
                        {expandedResource === resource.id && resource.description && (
                          <div className="px-4 pb-4 pt-2 border-t bg-gray-50">
                            <p className="text-sm text-gray-600">{resource.description}</p>
                          </div>
                        )}
                      </div>
                    ))}

                    {filteredResources.length === 0 && (
                      <div className="text-center py-8">
                        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500">No resources found</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="assignments">
              <Card>
                <CardHeader>
                  <CardTitle>Assignments</CardTitle>
                  <CardDescription>Submit your assignments before due date</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {assignments.map((assignment) => (
                      <div key={assignment.id} className="border rounded-lg p-4 hover:bg-gray-50">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-start justify-between">
                              <div>
                                <h4 className="font-semibold text-gray-900">{assignment.title}</h4>
                                <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                                  <span className="flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    Due: {assignment.dueDate}
                                  </span>
                                  {assignment.submissionDate && (
                                    <>
                                      <span>•</span>
                                      <span className="flex items-center gap-1">
                                        <CheckCircle className="h-3 w-3 text-green-500" />
                                        Submitted: {assignment.submissionDate}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                              {getStatusBadge(assignment)}
                            </div>
                            
                            {assignment.status === 'graded' && (
                              <div className="mt-4 space-y-3">
                                <div className="flex items-center gap-4">
                                  <div className="text-center">
                                    <p className="text-2xl font-bold text-green-600">
                                      {assignment.score}/{assignment.maxScore}
                                    </p>
                                    <p className="text-sm text-gray-500">Score</p>
                                  </div>
                                  <div className="flex-1">
                                    <Progress 
                                      value={(assignment.score! / assignment.maxScore) * 100} 
                                      className="h-2" 
                                    />
                                  </div>
                                </div>
                                
                                {assignment.feedback && (
                                  <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                                    <p className="text-sm font-medium text-blue-800 mb-1">Instructor Feedback:</p>
                                    <p className="text-sm text-blue-700">{assignment.feedback}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          
                          <div className="flex flex-col gap-2 sm:w-auto w-full">
                            {assignment.status === 'pending' && (
                              <Button className="w-full">
                                Submit Assignment
                              </Button>
                            )}
                            <Button variant="outline" className="w-full">
                              View Details
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}

                    {assignments.length === 0 && (
                      <div className="text-center py-8">
                        <Award className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500">No assignments yet</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="discussion">
              <Card>
                <CardContent className="p-6">
                  <div className="text-center py-12">
                    <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Course Discussion</h3>
                    <p className="text-gray-600 mb-6">Join discussions with your classmates and instructor</p>
                    <Button>Open Discussion Forum</Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right Column - Quick Actions & Instructor */}
        <div className="space-y-6">
          {/* Instructor Card */}
          <Card>
            <CardHeader>
              <CardTitle>Instructor</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
{course.InstructorName?.charAt(0) ?? "?"}
                </div>
                <div>
                  <p className="font-semibold">{course.InstructorName}</p>
                  <p className="text-sm text-gray-500">Course Instructor</p>
                </div>
              </div>
              
              <Separator className="my-4" />
              
              <div className="space-y-3">
                <Button variant="outline" className="w-full justify-start gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Send Message
                </Button>
                <Button variant="outline" className="w-full justify-start gap-2">
                  <Calendar className="h-4 w-4" />
                  Schedule Meeting
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" className="w-full justify-start gap-2">
                <Download className="h-4 w-4" />
                Download Course Syllabus
              </Button>
              <Button variant="outline" className="w-full justify-start gap-2">
                <Calendar className="h-4 w-4" />
                View Course Schedule
              </Button>
              <Button variant="outline" className="w-full justify-start gap-2">
                <Users className="h-4 w-4" />
                Classmates List
              </Button>
              <Button variant="outline" className="w-full justify-start gap-2">
                <BarChart3 className="h-4 w-4" />
                View Grades
              </Button>
            </CardContent>
          </Card>

          {/* Upcoming Deadlines */}
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Deadlines</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {assignments
                  .filter(a => a.status === 'pending')
                  .slice(0, 3)
                  .map((assignment) => (
                    <div key={assignment.id} className="flex items-center justify-between p-3 rounded-lg bg-yellow-50 border border-yellow-200">
                      <div>
                        <p className="font-medium text-sm">{assignment.title}</p>
                        <p className="text-xs text-yellow-700 mt-1">
                          Due: {assignment.dueDate}
                        </p>
                      </div>
                      <AlertCircle className="h-5 w-5 text-yellow-600" />
                    </div>
                  ))}
                
                {assignments.filter(a => a.status === 'pending').length === 0 && (
                  <div className="text-center py-4">
                    <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
                    <p className="text-sm text-gray-600">No pending deadlines</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({ 
  title, 
  value, 
  icon: Icon, 
  color, 
  progress 
}: { 
  title: string; 
  value: string; 
  icon: any; 
  color: string;
  progress?: number;
}) {
  return (
    <Card className="overflow-hidden border-0 shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">{title}</p>
            <p className="text-2xl font-bold mt-2">{value}</p>
          </div>
          <div className={`p-3 rounded-xl bg-${color}-100 text-${color}-600`}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
        {progress !== undefined && (
          <Progress value={progress} className="mt-4 h-2" />
        )}
      </CardContent>
    </Card>
  );
}

function DetailItem({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-gray-100 rounded-lg">
        <Icon className="h-4 w-4 text-gray-600" />
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="font-medium">{value}</p>
      </div>
    </div>
  );
}

function CourseDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48 mt-2" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-48" />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-48" />
        </div>
      </div>
    </div>
  );
}