import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Search, Filter, BookOpen, Clock, Users, Star } from 'lucide-react';
import Navbar from '@/components/Navbar';
import CourseCard from '@/components/CourseCard';
import { useCourseContext } from '@/contexts/CourseContext';
import { useAuth } from '@/contexts/AuthContext';

const Courses = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const { courses } = useCourseContext();
  const { refreshEnrollmentRequests } = useAuth();

  // Refresh enrollment data when component mounts
  useEffect(() => {
    refreshEnrollmentRequests();
  }, [refreshEnrollmentRequests]);

  console.log('Courses page - Available courses:', courses);

  // Extended mock courses data as fallback
  const mockCourses = [
    {
      id: 1,
      title: "Full Stack Web Development",
      description: "Learn React, Node.js, and MongoDB in this comprehensive course",
      duration: "12 weeks",
      students: 1250,
      rating: 4.8,
      image: "photo-1461749280684-dccba630e2f6",
      level: "Beginner to Advanced",
      price: "Free",
      category: "web-development",
      certificate: true
    },
    {
      id: 2,
      title: "Python for Data Science",
      description: "Master Python programming with focus on data analysis and machine learning",
      duration: "8 weeks",
      students: 890,
      rating: 4.9,
      image: "photo-1526374965328-7f61d4dc18c5",
      level: "Intermediate",
      price: "Free",
      category: "data-science",
      certificate: true
    },
    {
      id: 3,
      title: "Mobile App Development",
      description: "Build cross-platform mobile apps with React Native",
      duration: "10 weeks",
      students: 567,
      rating: 4.7,
      image: "photo-1581091226825-a6a2a5aee158",
      level: "Beginner",
      price: "Free",
      category: "mobile-development",
      certificate: false
    },
    {
      id: 4,
      title: "Machine Learning Fundamentals",
      description: "Introduction to machine learning algorithms and applications",
      duration: "6 weeks",
      students: 723,
      rating: 4.6,
      image: "photo-1555949963-aa79dcee981c",
      level: "Intermediate",
      price: "Free",
      category: "data-science",
      certificate: true
    },
    {
      id: 5,
      title: "UI/UX Design Principles",
      description: "Learn modern design principles and user experience best practices",
      duration: "4 weeks",
      students: 445,
      rating: 4.8,
      image: "photo-1561070791-2526d30994b5",
      level: "Beginner",
      price: "Free",
      category: "design",
      certificate: false
    },
    {
      id: 6,
      title: "DevOps with Docker & Kubernetes",
      description: "Master containerization and orchestration for modern applications",
      duration: "8 weeks",
      students: 312,
      rating: 4.7,
      image: "photo-1518432031352-d6fc5c10da5a",
      level: "Advanced",
      price: "Free",
      category: "devops",
      certificate: true
    }
  ];

  // Helper function to convert File to URL string
  const getImageUrl = (imageData: string | File | null | undefined): string => {
    if (!imageData) {
      return "photo-1461749280684-dccba630e2f6"; // Default fallback
    }
    
    if (typeof imageData === 'string') {
      return imageData;
    }
    
    if (imageData instanceof File) {
      return URL.createObjectURL(imageData);
    }
    
    return "photo-1461749280684-dccba630e2f6"; // Fallback
  };

  // Convert context courses to the format expected by CourseCard
  const contextCourses = courses.map(course => {
    // Create a clean numeric ID for CourseCard
    const numericId = course.id.replace('course-', '');
    console.log(`Converting course ${course.id} to numeric ID: ${numericId}`);
    
    // Convert File objects to URL strings
    const imageUrl = getImageUrl(course.thumbnailPreview || course.thumbnail);
    const thumbnailUrl = getImageUrl(course.thumbnailPreview || course.thumbnail);
    
    console.log('Course image conversion:', {
      courseId: course.id,
      original: course.thumbnail,
      preview: course.thumbnailPreview,
      converted: imageUrl
    });
    
    return {
      id: parseInt(numericId) || Math.random(),
      originalId: course.id, // Keep original ID for navigation
      title: course.title,
      description: course.description,
      duration: course.duration || 'Duration TBD', // Use admin-set duration directly
      students: 0, // New courses start with 0 students
      rating: 5.0, // Default rating for new courses
      image: imageUrl, // Now guaranteed to be a string
      thumbnail: thumbnailUrl, // Now guaranteed to be a string
      level: course.level || "All levels",
      price: course.price,
      category: course.category || "custom",
      certificate: course.certificate // Properly pass through the certificate boolean
    };
  });

  // Add originalId property to mock courses for consistency
  const mockCoursesWithOriginalId = mockCourses.map(course => ({
    ...course,
    originalId: course.id.toString()
  }));

  // Only use context courses (real courses from admin)
  const allCourses = contextCourses;

  console.log('All courses for display:', allCourses);

  const categories = [
    { id: 'all', name: 'All Courses' },
    { id: 'web-development', name: 'Web Development' },
    { id: 'data-science', name: 'Data Science' },
    { id: 'mobile-development', name: 'Mobile Development' },
    { id: 'design', name: 'Design' },
    { id: 'devops', name: 'DevOps' },
    { id: 'custom', name: 'Custom Courses' }
  ];

  const filteredCourses = allCourses.filter(course => {
    const matchesSearch = course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         course.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || course.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-background">
      <Navbar onOpenAuth={() => {}} />
      
      <div className="container mx-auto px-4 py-6 sm:py-8">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-12">
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Explore Our Courses</h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto px-4">
            Discover a wide range of courses designed to help you advance your career and develop new skills.
          </p>
        </div>

        {/* Search and Filter */}
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-col gap-4 mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <Input
                placeholder="Search courses..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl border-border bg-background"
              />
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Filter className="text-muted-foreground w-4 h-4" />
              <span className="text-muted-foreground">Filter by category:</span>
            </div>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <Button
                key={category.id}
                variant={selectedCategory === category.id ? "default" : "outline"}
                onClick={() => setSelectedCategory(category.id)}
                className={`rounded-full text-xs sm:text-sm ${
                  selectedCategory === category.id 
                    ? 'bg-[#191970] hover:bg-[#2a2a7a]' 
                    : 'border-border hover:border-muted-foreground'
                }`}
                size="sm"
              >
                {category.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Course Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
          <Card className="border-border shadow-md rounded-2xl bg-card">
            <CardContent className="p-4 sm:p-6 text-center">
              <BookOpen className="w-6 h-6 sm:w-8 sm:h-8 text-[#191970] mx-auto mb-2" />
              <div className="text-xl sm:text-2xl font-bold text-foreground">{allCourses.length}</div>
              <div className="text-xs sm:text-sm text-muted-foreground">Total Courses</div>
            </CardContent>
          </Card>
          
          <Card className="border-border shadow-md rounded-2xl bg-card">
            <CardContent className="p-4 sm:p-6 text-center">
              <Users className="w-6 h-6 sm:w-8 sm:h-8 text-green-600 mx-auto mb-2" />
              <div className="text-xl sm:text-2xl font-bold text-foreground">
                {allCourses.reduce((sum, course) => sum + course.students, 0).toLocaleString()}
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground">Total Students</div>
            </CardContent>
          </Card>
          
          
          <Card className="border-border shadow-md rounded-2xl bg-card">
            <CardContent className="p-4 sm:p-6 text-center">
              <Clock className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600 mx-auto mb-2" />
              <div className="text-xl sm:text-2xl font-bold text-foreground">8</div>
              <div className="text-xs sm:text-sm text-muted-foreground">Avg. Duration (weeks)</div>
            </CardContent>
          </Card>
        </div>

        {/* Results */}
        <div className="mb-6">
          <p className="text-muted-foreground text-sm sm:text-base">
            Showing {filteredCourses.length} of {allCourses.length} courses
          </p>
        </div>

        {/* Courses Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          {filteredCourses.map((course) => (
            <CourseCard key={course.originalId || course.id} course={course} />
          ))}
        </div>

        {/* No Results */}
        {filteredCourses.length === 0 && (
          <div className="text-center py-12">
            <BookOpen className="w-12 h-12 sm:w-16 sm:h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg sm:text-xl font-semibold text-foreground mb-2">No courses found</h3>
            <p className="text-muted-foreground mb-4">Try adjusting your search criteria or browse all courses.</p>
            <Button 
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('all');
              }}
              className="bg-[#191970] hover:bg-[#2a2a7a] rounded-xl"
            >
              Clear Filters
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Courses;
