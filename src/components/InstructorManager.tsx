import React, { useEffect, useState } from "react";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCourseContext } from "@/contexts/CourseContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Users, Plus, X, BookOpen, Trash2, Eye } from "lucide-react";

interface EnrolledStudent {
  userId: string;
  userName: string;
  enrolledAt: string;
}

interface Instructor {
  id: string;
  name: string;
  courseIds: string[];
}

const InstructorManager: React.FC = () => {
  const { courses } = useCourseContext();
  const { toast } = useToast();

  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(false);
  const [newInstructorOpen, setNewInstructorOpen] = useState(false);

  // New instructor form state
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Mapping state
  const [selectedInstructor, setSelectedInstructor] = useState<string>("");
  const [selectedCourseToMap, setSelectedCourseToMap] = useState<string>("");

  // Enrolled students view state
  const [viewInstructorId, setViewInstructorId] = useState<string | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<Record<string, EnrolledStudent[]>>({});
  const [viewLoading, setViewLoading] = useState(false);

  useEffect(() => {
    loadInstructors();
  }, []);

  const loadInstructors = async () => {
    setLoading(true);
    try {
      // Get all instructors
      const { data: usersData, error: usersError } = await supabase
        .from("users")
        .select("id, name")
        .eq("role", "instructor");

      if (usersError) throw usersError;

      // Get all course mappings
      const { data: mappingsData, error: mappingsError } = await supabase
        .from("course_instructors" as any)
        .select("instructor_id, course_id");

      if (mappingsError) throw mappingsError;

      const mappedInstructors: Instructor[] = (usersData || []).map((u: any) => ({
        id: u.id,
        name: u.name,
        courseIds: (mappingsData || [])
          .filter((m: any) => m.instructor_id === u.id)
          .map((m: any) => m.course_id),
      }));

      setInstructors(mappedInstructors);
    } catch (e: any) {
      console.error("loadInstructors error:", e);
      toast({ title: "Error", description: e.message || "Failed to load instructors.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const createInstructor = async () => {
    if (!newName.trim() || !newPassword.trim()) {
      toast({ title: "Validation", description: "Please fill in username and password.", variant: "destructive" });
      return;
    }

    try {
      const fakeEmail = `${newName.trim().replace(/\s+/g, '_')}@placeholder.local`;
      const { error } = await supabase.from("users").insert({
        name: newName.trim(),
        email: fakeEmail,
        password: newPassword.trim(),
        role: "instructor",
      });

      if (error) throw error;

      toast({ title: "Instructor Created", description: `${newName} has been added as an instructor.` });
      setNewName("");
      setNewPassword("");
      setNewInstructorOpen(false);
      await loadInstructors();
    } catch (e: any) {
      console.error("createInstructor error:", e);
      toast({ title: "Error", description: e.message || "Failed to create instructor.", variant: "destructive" });
    }
  };

  const mapCourse = async () => {
    if (!selectedInstructor || !selectedCourseToMap) {
      toast({ title: "Validation", description: "Select both an instructor and a course.", variant: "destructive" });
      return;
    }

    try {
      const { error } = await (supabase.from("course_instructors" as any) as any).insert({
        instructor_id: selectedInstructor,
        course_id: selectedCourseToMap,
      });

      if (error) throw error;

      toast({ title: "Course Mapped", description: "Course has been assigned to the instructor." });
      setSelectedCourseToMap("");
      await loadInstructors();
    } catch (e: any) {
      console.error("mapCourse error:", e);
      toast({ title: "Error", description: e.message || "Failed to map course.", variant: "destructive" });
    }
  };

  const unmapCourse = async (instructorId: string, courseId: string) => {
    try {
      const { error } = await supabase
        .from("course_instructors" as any)
        .delete()
        .eq("instructor_id", instructorId)
        .eq("course_id", courseId);

      if (error) throw error;

      toast({ title: "Course Unmapped", description: "Course has been removed from the instructor." });
      await loadInstructors();
    } catch (e: any) {
      console.error("unmapCourse error:", e);
      toast({ title: "Error", description: e.message || "Failed to unmap course.", variant: "destructive" });
    }
  };

  const deleteInstructor = async (instructorId: string) => {
    if (!confirm("Are you sure you want to delete this instructor?")) return;
    try {
      // Delete mappings first
      await (supabase as any).from("course_instructors").delete().eq("instructor_id", instructorId);
      // Delete user
      const { error } = await supabase.from("users").delete().eq("id", instructorId);
      if (error) throw error;

      toast({ title: "Instructor Deleted" });
      await loadInstructors();
    } catch (e: any) {
      console.error("deleteInstructor error:", e);
      toast({ title: "Error", description: e.message || "Failed to delete instructor.", variant: "destructive" });
    }
  };

  const selectedInstructorData = instructors.find((i) => i.id === selectedInstructor);
  const availableCoursesToMap = courses.filter(
    (c) => !selectedInstructorData?.courseIds.includes(c.id)
  );

  const loadEnrolledStudents = async (instructorId: string) => {
    setViewLoading(true);
    setViewInstructorId(instructorId);
    try {
      const inst = instructors.find((i) => i.id === instructorId);
      if (!inst) {
        setEnrolledStudents({});
        setViewLoading(false);
        return;
      }
      const courseIds = inst.courseIds;
      if (courseIds.length === 0) {
        setEnrolledStudents({});
        setViewLoading(false);
        return;
      }

      const { data: enrollmentData, error } = await supabase
        .from("enrollments")
        .select("course_id, user_id, created_at")
        .in("course_id", courseIds)
        .eq("status", "active");

      if (error) throw error;

      const userIds = [...new Set((enrollmentData || []).map((e: any) => e.user_id))];
      let userMap: Record<string, string> = {};
      if (userIds.length > 0) {
        const { data: userData } = await supabase
          .from("users")
          .select("id, name")
          .in("id", userIds);
        userMap = (userData || []).reduce((acc: any, u: any) => {
          acc[u.id] = u.name;
          return acc;
        }, {});
      }

      const grouped: Record<string, EnrolledStudent[]> = {};
      for (const cid of courseIds) {
        grouped[cid] = [];
      }
      for (const e of enrollmentData || []) {
        const cid = e.course_id;
        if (!grouped[cid]) grouped[cid] = [];
        grouped[cid].push({
          userId: e.user_id,
          userName: userMap[e.user_id] || "Unknown",
          enrolledAt: e.created_at,
        });
      }
      setEnrolledStudents(grouped);
    } catch (e: any) {
      console.error("loadEnrolledStudents error:", e);
      toast({ title: "Error", description: e.message || "Failed to load enrolled students.", variant: "destructive" });
    } finally {
      setViewLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-bold text-gray-900">Instructor Management</CardTitle>
              <CardDescription>Create instructors and map courses to them</CardDescription>
            </div>
            <Dialog open={newInstructorOpen} onOpenChange={setNewInstructorOpen}>
              <DialogTrigger asChild>
                <Button className="bg-[#191970] hover:bg-[#2a2a7a] rounded-xl">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Instructor
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Create New Instructor</DialogTitle>
                  <DialogDescription>
                    Add a new instructor account. They will be able to view submissions and completion for their mapped courses.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <Label htmlFor="inst-name">Username</Label>
                    <Input
                      id="inst-name"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Instructor username"
                      className="rounded-xl"
                    />
                  </div>
                  <div>
                    <Label htmlFor="inst-password">Password</Label>
                    <Input
                      id="inst-password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Set a password"
                      className="rounded-xl"
                    />
                  </div>
                  <Button className="w-full bg-[#191970] hover:bg-[#2a2a7a] rounded-xl" onClick={createInstructor}>
                    Create Instructor
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p className="text-gray-500">Loading...</p>
          ) : instructors.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No instructors found. Create one to get started.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {instructors.map((inst) => (
                <Card key={inst.id} className="border border-gray-200 rounded-xl">
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="font-semibold text-gray-900">{inst.name}</h4>
                          <Badge variant="secondary" className="rounded-lg">Instructor</Badge>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {inst.courseIds.length === 0 ? (
                            <span className="text-sm text-gray-500">No courses assigned</span>
                          ) : (
                            inst.courseIds.map((cid) => {
                              const course = courses.find((c) => c.id === cid);
                              return (
                                <Badge
                                  key={cid}
                                  className="bg-blue-100 text-blue-800 rounded-lg cursor-pointer hover:bg-red-100 hover:text-red-800 transition-colors"
                                  onClick={() => unmapCourse(inst.id, cid)}
                                  title="Click to unmap"
                                >
                                  <BookOpen className="w-3 h-3 mr-1" />
                                  {course?.title || cid}
                                  <X className="w-3 h-3 ml-1" />
                                </Badge>
                              );
                            })
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-xl text-blue-600 hover:bg-blue-50 hover:text-blue-700"
                          onClick={() => loadEnrolledStudents(inst.id)}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View Students
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-xl text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => deleteInstructor(inst.id)}
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Map Course Section */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Map Courses to Instructor</CardTitle>
          <CardDescription>Select an instructor and assign courses to them</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Instructor</label>
              <Select value={selectedInstructor} onValueChange={setSelectedInstructor}>
                <SelectTrigger className="w-full rounded-xl border border-gray-300 bg-white">
                  <SelectValue placeholder="Select instructor" />
                </SelectTrigger>
                <SelectContent className="bg-white border border-gray-300 rounded-xl shadow-lg z-[1000]">
                  {instructors.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course</label>
              <Select value={selectedCourseToMap} onValueChange={setSelectedCourseToMap}>
                <SelectTrigger className="w-full rounded-xl border border-gray-300 bg-white">
                  <SelectValue placeholder="Select course" />
                </SelectTrigger>
                <SelectContent className="bg-white border border-gray-300 rounded-xl shadow-lg z-[1000] max-h-[300px] overflow-y-auto">
                  {availableCoursesToMap.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No available courses
                    </SelectItem>
                  ) : (
                    availableCoursesToMap.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.title}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <Button
              className="bg-green-600 hover:bg-green-700 rounded-xl"
              onClick={mapCourse}
              disabled={!selectedInstructor || !selectedCourseToMap}
            >
              <Plus className="w-4 h-4 mr-2" />
              Map Course
            </Button>
          </div>
        </CardContent>
      </Card>
      {/* View Enrolled Students Dialog */}
      <Dialog open={!!viewInstructorId} onOpenChange={(open) => { if (!open) { setViewInstructorId(null); setEnrolledStudents({}); } }}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Enrolled Students</DialogTitle>
            <DialogDescription>
              Students enrolled in courses assigned to{" "}
              <strong>{instructors.find((i) => i.id === viewInstructorId)?.name}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 space-y-4">
            {viewLoading ? (
              <p className="text-gray-500">Loading...</p>
            ) : Object.keys(enrolledStudents).length === 0 ? (
              <p className="text-gray-500">No enrolled students found for this instructor&apos;s courses.</p>
            ) : (
              Object.entries(enrolledStudents).map(([courseId, students]) => {
                const course = courses.find((c) => c.id === courseId);
                return (
                  <div key={courseId} className="border rounded-xl p-3">
                    <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-blue-600" />
                      {course?.title || "Unknown Course"}
                    </h4>
                    {students.length === 0 ? (
                      <p className="text-sm text-gray-500">No students enrolled yet.</p>
                    ) : (
                      <div className="space-y-1">
                        {students.map((s) => (
                          <div key={s.userId} className="flex justify-between text-sm">
                            <span className="text-gray-800">{s.userName}</span>
                            <span className="text-gray-500">
                              {new Date(s.enrolledAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                        <p className="text-xs text-gray-400 mt-1">Total: {students.length} student(s)</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default InstructorManager;
