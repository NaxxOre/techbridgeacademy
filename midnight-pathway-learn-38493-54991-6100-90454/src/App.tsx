
import { Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { CourseProvider } from "@/contexts/CourseContext";
import { ThemeProvider } from "next-themes";
import Index from "./pages/Index";
import Courses from "./pages/Courses";
import CourseDetail from "./pages/CourseDetail";
import CourseLearning from "./pages/CourseLearning";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Dashboard from "./pages/Dashboard";
import AdminPanel from "./pages/AdminPanel";
import InstructorPanel from "./pages/InstructorPanel";
import AssignmentPage from "./pages/AssignmentPage";
import QuizResults from "./pages/QuizResults";
import NotFound from "./pages/NotFound";
import VerifyInstructions from "@/pages/VerifyInstructions";
import AppFooter from "@/components/AppFooter";
const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <AuthProvider>
        <CourseProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <div className="min-h-screen bg-background flex flex-col">
                <div className="flex-1">
                  <Routes>
                    <Route path="/" element={<Index />} />
                    <Route path="/courses" element={<Courses />} />
                    <Route path="/course/:id" element={<CourseDetail />} />
                    <Route path="/course/:id/learn" element={<CourseLearning />} />
                    <Route path="/course/:courseId/assignment/:assignmentId" element={<AssignmentPage />} />
                    <Route path="/course/:courseId/quiz/:assignmentId/results" element={<QuizResults />} />
                    <Route path="/learn/:id" element={<CourseLearning />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/admin" element={<AdminPanel />} />
                    <Route path="/instructor" element={<InstructorPanel />} />
                    <Route path="/verify-instructions" element={<VerifyInstructions />} />
                    <Route path="/assignment/:courseId/:moduleId/:assignmentId" element={<AssignmentPage />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </div>
                <AppFooter />
              </div>
            </BrowserRouter>
          </TooltipProvider>
        </CourseProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
