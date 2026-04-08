
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { notifyAdminTelegram } from '@/lib/telegramNotifications';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'admin';
}

interface UserWithPassword {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'admin';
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
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  signup: (email: string, password: string, name: string) => Promise<boolean>;
  requestEnrollment: (courseId: string, courseTitle: string) => Promise<{ success: boolean }>;
  getEnrollmentRequests: () => EnrollmentRequest[];
  updateEnrollmentRequest: (requestId: string, status: 'approved' | 'rejected') => Promise<void>;
  getUserEnrollments: () => string[];
  isUserEnrolled: (courseId: string) => Promise<boolean>;
  hasUserPendingRequest: (courseId: string) => boolean;
  refreshEnrollmentRequests: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [enrollmentRequests, setEnrollmentRequests] = useState<EnrollmentRequest[]>([]);

  // Load data from database and localStorage on initialization
  useEffect(() => {
    loadEnrollmentRequests();
    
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
  }, []);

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

  const loadEnrollmentRequests = async () => {
    try {
      const { data, error } = await supabase
        .from('enrollment_requests')
        .select('*');
      
      if (error) {
        console.error('Error loading enrollment requests:', error);
        // Fallback to localStorage
        const savedRequests = localStorage.getItem('enrollmentRequests');
        if (savedRequests) {
          setEnrollmentRequests(JSON.parse(savedRequests));
        }
      } else {
        const requests: EnrollmentRequest[] = data.map(req => ({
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
      }
    } catch (error) {
      console.error('Error loading enrollment requests:', error);
    }
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      console.log('Login attempt for email:', email);
      
      // Query the users table to find user with matching email
      const { data: userData, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .single();
      
      if (error || !userData) {
        console.log('User not found in database:', error);
        return false;
      }
      
      // Verify password matches
      if (userData.password !== password) {
        console.log('Invalid password for user:', email);
        return false;
      }
      
      // Login successful - set user
      const loggedInUser: User = {
        id: userData.id,
        email: userData.email,
        name: userData.name,
        role: userData.role as 'student' | 'admin'
      };
      
      setUser(loggedInUser);
      console.log('User logged in successfully:', loggedInUser);
      
      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  };

  const logout = () => {
    setUser(null);
    console.log('User logged out');
  };

  const signup = async (email: string, password: string, name: string): Promise<boolean> => {
    try {
      console.log('Signup attempt for email:', email);
      
      // Check if user already exists in database
      const { data: existingUser, error: checkError } = await supabase
        .from('users')
        .select('id')
        .eq('email', email)
        .single();
      
      if (existingUser) {
        console.log('User already exists');
        return false;
      }
      
      // Determine role (admin for specific emails)
      const isAdmin = email === 'admin123admin@gmail.com' || email === 'admin@example.com';
      const role = isAdmin ? 'admin' : 'student';
      
      // Insert new user into database
      const { data: newUserData, error: insertError } = await supabase
        .from('users')
        .insert({
          email,
          name: isAdmin ? 'Admin User' : name,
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
        email: newUserData.email,
        name: newUserData.name,
        role: newUserData.role as 'student' | 'admin'
      };
      
      setUser(newUser);
      console.log('User signed up successfully:', newUser);
      
      return true;
    } catch (error) {
      console.error('Signup error:', error);
      return false;
    }
  };

  const requestEnrollment = async (courseId: string, courseTitle: string): Promise<{ success: boolean }> => {
    if (!user) {
      console.log('No user found for enrollment request');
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
      console.log('Enrollment request created:', newRequest);
      void notifyAdminTelegram({
        type: 'enrollment_request_created',
        requestId: newRequestData.id,
      });
      return { success: true };
    } catch (error) {
      console.error('Error creating enrollment request:', error);
      return { success: false };
    }
  };

  const getEnrollmentRequests = () => enrollmentRequests;

  const updateEnrollmentRequest = async (requestId: string, status: 'approved' | 'rejected') => {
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
              console.log(`Created enrollment for user ${request.userId} in course ${request.courseId}`);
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
      console.log(`Enrollment request ${requestId} updated to ${status}`);
    } catch (error) {
      console.error('Error updating enrollment request:', error);
    }
  };

  const getUserEnrollments = () => {
    if (!user) {
      console.log('No user found for getting enrollments');
      return [];
    }
    const enrollments = enrollmentRequests
      .filter(req => req.userId === user.id && req.status === 'approved')
      .map(req => req.courseId);
    console.log('User enrollments:', enrollments);
    return enrollments;
  };

  const isUserEnrolled = async (courseId: string): Promise<boolean> => {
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
        // Fallback: check if user has approved enrollment request
        return hasApprovedEnrollmentRequest(courseId);
      }
      
      if (enrollment) {
        console.log(`User ${user.id} is enrolled in course ${courseId} via enrollments table`);
        return true;
      }
      
      // If no enrollment found, check if user has approved enrollment request
      const hasApproved = hasApprovedEnrollmentRequest(courseId);
      if (hasApproved) {
        console.log(`User ${user.id} has approved enrollment request for course ${courseId} but no enrollment record`);
      } else {
        console.log(`User ${user.id} is NOT enrolled in course ${courseId} - no active enrollment found`);
      }
      return hasApproved;
    } catch (error) {
      console.error('Error checking enrollment:', error);
      return false;
    }
  };

  const hasApprovedEnrollmentRequest = (courseId: string): boolean => {
    if (!user) return false;
    const userRequests = enrollmentRequests
      .filter(req => req.userId === user.id && req.courseId === courseId)
      .sort((a, b) => new Date(b.requestDate).getTime() - new Date(a.requestDate).getTime());
    
    const latestRequest = userRequests[0];
    return latestRequest?.status === 'approved';
  };

  const hasUserPendingRequest = (courseId: string) => {
    if (!user) return false;
    // Check if the most recent request is pending (ignore older requests)
    const userRequests = enrollmentRequests
      .filter(req => req.userId === user.id && req.courseId === courseId)
      .sort((a, b) => new Date(b.requestDate).getTime() - new Date(a.requestDate).getTime());
    
    const latestRequest = userRequests[0];
    const hasPending = latestRequest?.status === 'pending';
    console.log(`User ${user.id} has pending request for course ${courseId}:`, hasPending, 'Latest request:', latestRequest);
    return hasPending;
  };

  const refreshEnrollmentRequests = async () => {
    await loadEnrollmentRequests();
  };

  return (
    <AuthContext.Provider value={{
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
      refreshEnrollmentRequests
    }}>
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
