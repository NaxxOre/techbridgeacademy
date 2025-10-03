
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';
import CourseLearningView from '@/components/CourseLearningView';
import Navbar from '@/components/Navbar';
import AuthModal from '@/components/AuthModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, AlertTriangle, BookOpen } from 'lucide-react';

const CourseLearning = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getCourse } = useCourseContext();
  const { user, isUserEnrolled, requestEnrollment, hasUserPendingRequest } = useAuth();
  const [isCheckingEnrollment, setIsCheckingEnrollment] = useState(true);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const course = getCourse(id || '');

  // Check authentication and enrollment
  useEffect(() => {
    const checkAccess = async () => {
      if (!user) {
        setIsCheckingEnrollment(false);
        return;
      }

      if (!course || !id) {
        setIsCheckingEnrollment(false);
        return;
      }

      // Admin users have access to all courses
      if (user.role === 'admin') {
        setIsEnrolled(true);
        setIsCheckingEnrollment(false);
        return;
      }

      // Check enrollment for regular users
      try {
        const enrolled = await isUserEnrolled(course.id);
        setIsEnrolled(enrolled);
      } catch (error) {
        console.error('Error checking enrollment:', error);
        setIsEnrolled(false);
      }
      
      setIsCheckingEnrollment(false);
    };

    checkAccess();
  }, [user, course, id, isUserEnrolled]);

  // Handle enrollment request
  const handleEnrollmentRequest = async () => {
    if (!user || !course) return;
    
    const result = await requestEnrollment(course.id, course.title);
    if (result.success) {
      // Refresh page to show updated status
      window.location.reload();
    }
  };

  // Loading state
  if (isCheckingEnrollment) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar onOpenAuth={() => setAuthModalOpen(true)} />
        <div className="container mx-auto px-4 py-6">
          <div className="text-center max-w-md mx-auto">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-gray-600">Checking access...</p>
          </div>
        </div>
        <AuthModal 
          isOpen={authModalOpen} 
          onClose={() => setAuthModalOpen(false)} 
          mode="login" 
        />
      </div>
    );
  }

  // Course not found
  if (!course) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar onOpenAuth={() => setAuthModalOpen(true)} />
        <div className="container mx-auto px-4 py-6">
          <div className="text-center max-w-md mx-auto">
            <AlertTriangle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
            <h1 className="text-xl sm:text-2xl font-bold mb-4">Course Not Found</h1>
            <p className="text-gray-600 text-sm sm:text-base mb-6">The course you're looking for doesn't exist.</p>
            <Button onClick={() => navigate('/courses')} className="bg-primary hover:bg-primary/90">
              Browse Courses
            </Button>
          </div>
        </div>
        <AuthModal 
          isOpen={authModalOpen} 
          onClose={() => setAuthModalOpen(false)} 
          mode="login" 
        />
      </div>
    );
  }

  // User not authenticated
  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar onOpenAuth={() => setAuthModalOpen(true)} />
        <div className="container mx-auto px-4 py-6">
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <Lock className="w-16 h-16 text-primary mx-auto mb-4" />
              <CardTitle className="text-xl">Authentication Required</CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-gray-600">You need to be signed in to access this course.</p>
              <div className="space-y-2">
                <Button 
                  onClick={() => setAuthModalOpen(true)} 
                  className="w-full bg-primary hover:bg-primary/90"
                >
                  Sign In
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => navigate('/courses')} 
                  className="w-full"
                >
                  Browse Courses
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
        <AuthModal 
          isOpen={authModalOpen} 
          onClose={() => setAuthModalOpen(false)} 
          mode="login" 
        />
      </div>
    );
  }

  // User not enrolled
  if (!isEnrolled) {
    const hasPendingRequest = hasUserPendingRequest(course.id);
    
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar onOpenAuth={() => setAuthModalOpen(true)} />
        <div className="container mx-auto px-4 py-6">
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <Lock className="w-16 h-16 text-orange-500 mx-auto mb-4" />
              <CardTitle className="text-xl">Course Access Required</CardTitle>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <div>
                <h3 className="font-semibold text-lg mb-2">{course.title}</h3>
                <p className="text-gray-600 mb-4">
                  You need to be enrolled in this course to access the content.
                </p>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-center justify-center mb-2">
                  <BookOpen className="w-5 h-5 text-yellow-600 mr-2" />
                  <span className="text-yellow-800 font-medium">Enrollment Required</span>
                </div>
                <p className="text-yellow-700 text-sm">
                  This course requires enrollment approval. Please contact an administrator.
                </p>
              </div>
              
              <Button 
                variant="outline" 
                onClick={() => navigate('/courses')} 
                className="w-full mt-4"
              >
                Browse Other Courses
              </Button>
            </CardContent>
          </Card>
        </div>
        <AuthModal 
          isOpen={authModalOpen} 
          onClose={() => setAuthModalOpen(false)} 
          mode="login" 
        />
      </div>
    );
  }

  // User has access - show course content
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar onOpenAuth={() => setAuthModalOpen(true)} />
      <div className="container mx-auto px-2 sm:px-4 py-4 sm:py-6">
        <CourseLearningView course={course} />
      </div>
      
      <AuthModal 
        isOpen={authModalOpen} 
        onClose={() => setAuthModalOpen(false)} 
        mode="login" 
      />
    </div>
  );
};

export default CourseLearning;
