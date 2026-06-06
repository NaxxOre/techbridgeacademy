import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Clock, Users, BookOpen, Plus, Edit, ArrowLeft, Lock, FileText, MessageSquare, Video, Trophy, CreditCard, UserCog } from 'lucide-react';
import ComprehensiveCourseCreator from '@/components/ComprehensiveCourseCreator';
import EditCourseManager from '@/components/EditCourseManager';
import BatchModuleManager from '@/components/BatchModuleManager';
import SubmissionManager from '@/components/SubmissionManager';
import ReviewsManager from '@/components/ReviewsManager';
import DemoManager from '@/components/DemoManager';
import InboxManager from '@/components/InboxManager';
import CompletionTracker from '@/components/CompletionTracker';
import PaymentManager from '@/components/PaymentManager';
import InstructorManager from '@/components/InstructorManager';

const AdminPanel = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="p-6 sm:p-8 text-center max-w-md w-full">
          <CardContent>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4">Access Denied</h2>
            <p className="text-gray-600 text-sm sm:text-base">You need admin privileges to access this page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-4 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Admin Panel</h1>
              <p className="text-gray-600 text-sm sm:text-base">Manage courses, enrollments, submissions, reviews, and track completion</p>
            </div>
            <Button 
              variant="outline" 
              onClick={() => navigate('/courses')}
              className="rounded-xl w-full sm:w-auto"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Courses
            </Button>
          </div>
        </div>

        <Tabs defaultValue="completion" className="space-y-4 sm:space-y-6">
          {/* Mobile-optimized tab list */}
          <div className="overflow-x-auto">
            <TabsList className="grid grid-cols-10 lg:grid-cols-10 bg-white rounded-2xl p-1 shadow-sm min-w-max w-full">
              <TabsTrigger value="completion" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <Trophy className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Completion</span>
              </TabsTrigger>
              <TabsTrigger value="inbox" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <MessageSquare className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Inbox</span>
              </TabsTrigger>
              <TabsTrigger value="submissions" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <FileText className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Submissions</span>
              </TabsTrigger>
              <TabsTrigger value="reviews" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <MessageSquare className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Reviews</span>
              </TabsTrigger>
              <TabsTrigger value="add-demo" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <Video className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Add Demo</span>
              </TabsTrigger>
              <TabsTrigger value="create-course" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <Plus className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Create Course</span>
              </TabsTrigger>
              <TabsTrigger value="edit-courses" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <Edit className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Edit Courses</span>
              </TabsTrigger>
              <TabsTrigger value="manage-courses" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <Lock className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Manage Courses</span>
              </TabsTrigger>
              <TabsTrigger value="payments" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <CreditCard className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Payments</span>
              </TabsTrigger>
              <TabsTrigger value="instructors" className="rounded-xl text-xs sm:text-sm px-2 sm:px-3">
                <UserCog className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                <span className="hidden sm:inline">Instructors</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Completion Tab */}
          <TabsContent value="completion">
            <CompletionTracker />
          </TabsContent>

          {/* Inbox Tab */}
          <TabsContent value="inbox">
            <InboxManager />
          </TabsContent>


          {/* Submissions Tab */}
          <TabsContent value="submissions">
            <SubmissionManager />
          </TabsContent>

          {/* Reviews Tab */}
          <TabsContent value="reviews">
            <ReviewsManager />
          </TabsContent>

          {/* Add Demo Tab */}
          <TabsContent value="add-demo">
            <DemoManager />
          </TabsContent>

          {/* Create Course Tab */}
          <TabsContent value="create-course">
            <ComprehensiveCourseCreator />
          </TabsContent>

          {/* Edit Courses Tab */}
          <TabsContent value="edit-courses">
            <EditCourseManager />
          </TabsContent>

          {/* Manage Courses Tab */}
          <TabsContent value="manage-courses">
            <BatchModuleManager />
          </TabsContent>

          {/* Payments Tab */}
          <TabsContent value="payments">
            <PaymentManager />
          </TabsContent>

          {/* Instructors Tab */}
          <TabsContent value="instructors">
            <InstructorManager />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminPanel;
