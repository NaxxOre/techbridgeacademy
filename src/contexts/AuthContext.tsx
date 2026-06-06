
import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
  useCallback,
  useMemo,
  useRef
} from 'react';
import { supabase } from '@/integrations/supabase/client';
import { notifyAdminTelegram } from '@/lib/telegramNotifications';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'admin' | 'instructor';
}

interface UserWithPassword {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'admin' | 'instructor';
  password: string;
}

interface EnrollmentRequest {
  id: string;
  userId: string;
  courseId: string;
  courseTitle: string;
  userName: string;
  userEmail: string;
  status: 'pending' | 'approved' | 'rejected';
  requestDate: string;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  signup: (username: string, password: string) => Promise<boolean>;
  requestEnrollment: (courseId: string, courseTitle: string) => Promise<{ success: boolean }>;
  getEnrollmentRequests: () => EnrollmentRequest[];
  updateEnrollmentRequest: (requestId: string, status: 'approved' | 'rejected') => Promise<void>;
  getUserEnrollments: () => string[];
  isUserEnrolled: (courseId: string) => Promise<boolean>;
  hasUserPendingRequest: (courseId: string) => boolean;
  refreshEnrollmentRequests: () => Promise<void>;
  getInstructorCourses: () => Promise<string[]>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [enrollmentRequests, setEnrollmentRequests] = useState<EnrollmentRequest[]>([]);
  const enrollmentRequestsLoadRef = useRef<Promise<void> | null>(null);

  // Save enrollment requests to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('enrollmentRequests', JSON.stringify(enrollmentRequests));
  }, [enrollmentRequests]);

  // Save current user to localStorage whenever it changes
  useEffect(() => {
    if (user) {
      localStorage.setItem('currentUser', JSON.stringify(user));
    } else {
      localStorage.removeItem('currentUser');
    }
  }, [user]);

  const loadEnrollmentRequests = useCallback(async () => {
    if (enrollmentRequestsLoadRef.current) {
      return enrollmentRequestsLoadRef.current;
    }

    const task = (async () => {
      try {
        const { data, error } = await supabase
          .from('enrollment_requests')
          .select('*');

        if (error) {
          console.error('Error loading enrollment requests:', error);
          const savedRequests = localStorage.getItem('enrollmentRequests');
          if (savedRequests) {
            setEnrollmentRequests(JSON.parse(savedRequests));
          }
          return;
        }

        const requests: EnrollmentRequest[] = (data || []).map(req => ({
          id: req.id,
          userId: req.user_id,
          courseId: req.course_id,
          courseTitle: req.course_title,
          userName: req.user_name,
          userEmail: req.user_email,
          status: req.status as 'pending' | 'approved' | 'rejected',
          requestDate: req.request_date
        }));
        setEnrollmentRequests(requests);
      } catch (error) {
        console.error('Error loading enrollment requests:', error);
      } finally {
        enrollmentRequestsLoadRef.current = null;
      }
    })();

    enrollmentRequestsLoadRef.current = task;
    return task;
  }, []);

  useEffect(() => {
    void loadEnrollmentRequests();
    
    // Check for saved user session
    const savedCurrentUser = localStorage.getItem('currentUser');
    if (savedCurrentUser) {
      try {
        setUser(JSON.parse(savedCurrentUser));
      } catch (error) {
        console.error('Error loading user from localStorage:', error);
        localStorage.removeItem('currentUser');
      }
    }
  }, [loadEnrollmentRequests]);

  const login = useCallback(async (username: string, password: string): Promise<boolean> => {
    try {
      // Query the users table to find user with matching username (name column)
      const { data: userData, error } = await supabase
        .from('users')
        .select('*')
        .eq('name', username)
        .single();

      if (error || !userData) {
        return false;
      }

      // Verify password matches
      if (userData.password !== password) {
        return false;
      }

      // Login successful - set user
      const loggedInUser: User = {
        id: userData.id,
        email: userData.email || '',
        name: userData.name,
        role: userData.role as 'student' | 'admin' | 'instructor'
      };

      setUser(loggedInUser);
      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const signup = useCallback(async (username: string, password: string): Promise<boolean> => {
    try {
      // Check if username already exists in database
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('name', username)
        .maybeSingle();

      if (existingUser) {
        return false;
      }

      // Determine role (admin for specific usernames)
      const isAdmin = username === 'admin' || username === 'admin123';
      const role = isAdmin ? 'admin' : 'student';
      const fakeEmail = `${username.replace(/\s+/g, '_')}@placeholder.local`;

      // Insert new user into database
      const { data: newUserData, error: insertError } = await supabase
        .from('users')
        .insert({
          name: username,
          email: fakeEmail,
          role,
          password: isAdmin ? 'admin123' : password
        })
        .select()
        .single();

      if (insertError) {
        console.error('Error creating user:', insertError);
        return false;
      }

      // Set as current user
      const newUser: User = {
        id: newUserData.id,
        email: newUserData.email || '',
        name: newUserData.name,
        role: newUserData.role as 'student' | 'admin' | 'instructor'
      };

      setUser(newUser);
      return true;
    } catch (error) {
      console.error('Signup error:', error);
      return false;
    }
  }, []);

  const requestEnrollment = useCallback(async (courseId: string, courseTitle: string): Promise<{ success: boolean }> => {
    if (!user) {
      return { success: false };
    }
    
    try {
      const { data: newRequestData, error } = await supabase
        .from('enrollment_requests')
        .insert({
          user_id: user.id,
          course_id: courseId,
          course_title: courseTitle,
          user_name: user.name,
          user_email: user.email,
          status: 'pending'
        })
        .select()
        .single();
      
      if (error) {
        console.error('Error creating enrollment request:', error);
        return { success: false };
      }
      
      const newRequest: EnrollmentRequest = {
        id: newRequestData.id,
        userId: newRequestData.user_id,
        courseId: newRequestData.course_id,
        courseTitle: newRequestData.course_title,
        userName: newRequestData.user_name,
        userEmail: newRequestData.user_email,
        status: newRequestData.status as 'pending' | 'approved' | 'rejected',
        requestDate: newRequestData.request_date
      };
      
      setEnrollmentRequests(prev => [...prev, newRequest]);
      // Enrollment request created
      void notifyAdminTelegram({
        type: 'enrollment_request_created',
        requestId: newRequestData.id,
      });
      return { success: true };
    } catch (error) {
      console.error('Error creating enrollment request:', error);
      return { success: false };
    }
  }, [user]);

  const getEnrollmentRequests = useCallback(() => enrollmentRequests, [enrollmentRequests]);

  const updateEnrollmentRequest = useCallback(async (requestId: string, status: 'approved' | 'rejected') => {
    try {
      const request = enrollmentRequests.find(req => req.id === requestId);
      const { error } = await supabase
        .from('enrollment_requests')
        .update({ status })
        .eq('id', requestId);
      
      if (error) {
        console.error('Error updating enrollment request:', error);
        return;
      }
      
      // If approved, create enrollment record
      if (status === 'approved') {
        if (request) {
          // Check if enrollment already exists to avoid duplicates
          const { data: existingEnrollment } = await supabase
            .from('enrollments')
            .select('id')
            .eq('user_id', request.userId)
            .eq('course_id', request.courseId)
            .maybeSingle();
            
          if (!existingEnrollment) {
            const { error: enrollmentError } = await supabase
              .from('enrollments')
              .insert({
                user_id: request.userId,
                course_id: request.courseId,
                status: 'active'
              });
            
            if (enrollmentError) {
              console.error('Error creating enrollment:', enrollmentError);
            } else {
              // Enrollment created
            }
          }
        }
      }

      if (request) {
        void notifyAdminTelegram({
          type: 'enrollment_request_status_changed',
          requestId: request.id,
        });
      }
      
      setEnrollmentRequests(prev =>
        prev.map(req => req.id === requestId ? { ...req, status } : req)
      );
      // Enrollment request updated
    } catch (error) {
      console.error('Error updating enrollment request:', error);
    }
  }, [enrollmentRequests]);

  const getUserEnrollments = useCallback(() => {
    if (!user) {
      return [];
    }
    return Array.from(new Set(enrollmentRequests
      .filter(req => req.userId === user.id && req.status === 'approved')
      .map(req => req.courseId)));
  }, [enrollmentRequests, user]);

  const hasApprovedEnrollmentRequest = useCallback((courseId: string): boolean => {
    if (!user) return false;
    const userRequests = enrollmentRequests
      .filter(req => req.userId === user.id && req.courseId === courseId)
      .sort((a, b) => new Date(b.requestDate).getTime() - new Date(a.requestDate).getTime());
    
    const latestRequest = userRequests[0];
    return latestRequest?.status === 'approved';
  }, [enrollmentRequests, user]);

  const isUserEnrolled = useCallback(async (courseId: string): Promise<boolean> => {
    if (!user) return false;
    
    try {
      // Check in enrollments table first - using maybeSingle to avoid errors when no record exists
      const { data: enrollment, error } = await supabase
        .from('enrollments')
        .select('*')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .eq('status', 'active')
        .maybeSingle();
      
      if (error) {
        console.error('Error checking enrollments table:', error);
        return hasApprovedEnrollmentRequest(courseId);
      }
      
      if (enrollment) {
        return true;
      }
      
      return hasApprovedEnrollmentRequest(courseId);
    } catch (error) {
      console.error('Error checking enrollment:', error);
      return false;
    }
  }, [hasApprovedEnrollmentRequest, user]);

  const hasUserPendingRequest = useCallback((courseId: string) => {
    if (!user) return false;
    const userRequests = enrollmentRequests
      .filter(req => req.userId === user.id && req.courseId === courseId)
      .sort((a, b) => new Date(b.requestDate).getTime() - new Date(a.requestDate).getTime());
    
    const latestRequest = userRequests[0];
    return latestRequest?.status === 'pending';
  }, [enrollmentRequests, user]);

  const refreshEnrollmentRequests = useCallback(async () => {
    await loadEnrollmentRequests();
  }, [loadEnrollmentRequests]);

  const getInstructorCourses = useCallback(async (): Promise<string[]> => {
    if (!user || user.role !== 'instructor') return [];
    try {
      const { data, error } = await supabase
        .from('course_instructors' as any)
        .select('course_id')
        .eq('instructor_id', user.id);
      if (error) {
        console.error('Error loading instructor courses:', error);
        return [];
      }
      return (data || []).map((row: any) => row.course_id);
    } catch (error) {
      console.error('Error loading instructor courses:', error);
      return [];
    }
  }, [user]);

  const contextValue = useMemo(() => ({
    user,
    login,
    logout,
    signup,
    requestEnrollment,
    getEnrollmentRequests,
    updateEnrollmentRequest,
    getUserEnrollments,
    isUserEnrolled,
    hasUserPendingRequest,
    refreshEnrollmentRequests,
    getInstructorCourses
  }), [
    user,
    login,
    logout,
    signup,
    requestEnrollment,
    getEnrollmentRequests,
    updateEnrollmentRequest,
    getUserEnrollments,
    isUserEnrolled,
    hasUserPendingRequest,
    refreshEnrollmentRequests,
    getInstructorCourses
  ]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
