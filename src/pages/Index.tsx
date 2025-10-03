import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GraduationCap, Users, Trophy, Star, BookOpen, Clock, ArrowRight, CheckCircle, Play, FileText, DollarSign, Calendar, Target, X } from 'lucide-react';
import Navbar from '@/components/Navbar';
import AuthModal from '@/components/AuthModal';
import CourseCard from '@/components/CourseCard';
import { useCourseContext } from '@/contexts/CourseContext';
import { supabase } from '@/integrations/supabase/client';

const Index = () => {
  const { courses } = useCourseContext();
  const [isVisible, setIsVisible] = useState({
    stats: false,
    features: false,
    courses: false,
    testimonials: false,
    cta: false
  });
  const [testimonials, setTestimonials] = useState([]);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoVideos, setDemoVideos] = useState([]);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setIsVisible(prev => ({
            ...prev,
            [entry.target.id]: true
          }));
        }
      });
    }, {
      threshold: 0.1
    });
    const elements = document.querySelectorAll('[data-animate]');
    elements.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Load testimonials from database
  useEffect(() => {
    const loadReviews = async () => {
      try {
        const { data, error } = await supabase
          .from('reviews')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error loading reviews:', error);
          // Fallback to default testimonials if database fails
          const defaultTestimonials = [{
            name: "Alice Johnson",
            title: "Web Developer",
            quote: "I landed my dream job after completing the Full Stack Web Development course. The hands-on projects were invaluable!",
            image: "https://images.unsplash.com/photo-1494790108377-be9c29b2933e?w=150&h=150&fit=crop&crop=face"
          }, {
            name: "Bob Williams",
            title: "Data Scientist",
            quote: "The Python for Data Science course gave me the skills I needed to excel in my career. The instructors were top-notch.",
            image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face"
          }, {
            name: "Charlie Brown",
            title: "Marketing Manager",
            quote: "The Digital Marketing Mastery course helped me boost my company's online presence. I highly recommend it!",
            image: "https://images.unsplash.com/photo-1507038366474-b631f05339e7?w=150&h=150&fit=crop&crop=face"
          }];
          setTestimonials(defaultTestimonials);
          return;
        }

        if (data && data.length > 0) {
          setTestimonials(data);
        } else {
          // Show default testimonials if no reviews in database
          const defaultTestimonials = [{
            name: "Alice Johnson",
            title: "Web Developer",
            quote: "I landed my dream job after completing the Full Stack Web Development course. The hands-on projects were invaluable!",
            image: "https://images.unsplash.com/photo-1494790108377-be9c29b2933e?w=150&h=150&fit=crop&crop=face"
          }, {
            name: "Bob Williams",
            title: "Data Scientist",
            quote: "The Python for Data Science course gave me the skills I needed to excel in my career. The instructors were top-notch.",
            image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face"
          }, {
            name: "Charlie Brown",
            title: "Marketing Manager",
            quote: "The Digital Marketing Mastery course helped me boost my company's online presence. I highly recommend it!",
            image: "https://images.unsplash.com/photo-1507038366474-b631f05339e7?w=150&h=150&fit=crop&crop=face"
          }];
          setTestimonials(defaultTestimonials);
        }
      } catch (error) {
        console.error('Error loading reviews:', error);
      }
    };

    loadReviews();
  }, []);

  // Load demo videos
  useEffect(() => {
    const savedDemoVideos = localStorage.getItem('demo_videos');
    if (savedDemoVideos) {
      setDemoVideos(JSON.parse(savedDemoVideos));
    }
  }, []);

  const stats = [{
    label: "Courses",
    value: `${courses.length}+`,
    icon: BookOpen,
    description: "Wide range of professional courses"
  }, {
    label: "Scheduled Modules",
    value: "Detailed",
    icon: Calendar,
    description: "Well-structured learning paths"
  }, {
    label: "Learning System",
    value: "Interactive",
    icon: Target,
    description: "Hands-on practical learning"
  }];
  
  const features = [{
    title: "Learn from Industry Experts",
    description: "Our courses are taught by experienced professionals who are passionate about sharing their knowledge.",
    icon: GraduationCap
  }, {
    title: "Flexible Learning Schedule",
    description: "Study at your own pace and on your own time. Access course materials 24/7.",
    icon: Clock
  }, {
    title: "Hands-on Projects",
    description: "Apply your knowledge with real-world projects and build a portfolio to showcase your skills.",
    icon: FileText
  }, {
    title: "Lifetime Access",
    description: "Get lifetime access to course materials and updates. Keep learning and growing.",
    icon: CheckCircle
  }];

  // Get courses with demo videos
  const coursesWithDemo = courses.filter(course => course.demoVideoEmbedCode);

  const handleWatchDemo = () => {
    if (demoVideos.length > 0) {
      setShowDemoModal(true);
    } else {
      // Fallback message if no demo videos
      alert('No demo videos available at the moment.');
    }
  };

  // Transform courses from context to match CourseCard expectations
  const transformedCourses = courses.map(course => ({
    id: parseInt(course.id.replace('course-', '')) || Math.random(),
    originalId: course.id,
    title: course.title,
    description: course.description,
    duration: course.duration || 'Duration TBD', // Use admin-set duration directly
    students: Math.floor(Math.random() * 5000) + 1000,
    rating: 4.5 + Math.random() * 0.5,
    image: course.thumbnailPreview || 'photo-1461749280684-dccba630e2f6',
    level: course.level || 'All levels',
    price: course.price,
    category: course.category,
    thumbnail: course.thumbnailPreview,
    certificate: course.certificate // Properly pass through the certificate boolean
  }));

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#191970] via-[#2a2a7a] to-[#4169e1] text-white">
        <div className="absolute inset-0 bg-black/20"></div>
        <div className="container mx-auto px-4 py-16 sm:py-20 relative z-10">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center bg-white/10 rounded-full px-4 sm:px-6 py-2 mb-6 sm:mb-8 backdrop-blur-sm animate-fade-in">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 mr-2 text-yellow-400" />
              <span className="text-xs sm:text-sm font-medium">Best online learning platform in Myanmar</span>
            </div>
            
            <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold mb-6 leading-tight animate-fade-in">
              Master New Skills
              <span className="block bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
                Advance Your Career
              </span>
            </h1>
            
            <p className="text-lg sm:text-xl md:text-2xl text-blue-100 mb-6 sm:mb-8 max-w-3xl mx-auto leading-relaxed animate-fade-in px-4">
              Join millions of learners worldwide. Get access to high-quality courses taught by industry experts.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in px-4">
              <Button size="lg" onClick={() => {}} className="bg-white text-[#191970] hover:bg-gray-100 rounded-xl px-6 sm:px-8 py-3 sm:py-4 text-base sm:text-lg font-semibold">
                Start Learning Today
                <ArrowRight className="ml-2 w-4 h-4 sm:w-5 sm:h-5" />
              </Button>
              <Button 
                size="lg" 
                variant="outline" 
                onClick={handleWatchDemo}
                className="border-white/30 rounded-xl px-6 sm:px-8 py-3 sm:py-4 text-base sm:text-lg backdrop-blur-sm bg-yellow-500 hover:bg-yellow-400 text-slate-900"
              >
                <Play className="mr-2 w-4 h-4 sm:w-5 sm:h-5" />
                Watch Demo
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-8 sm:py-12 bg-muted/50" id="stats" data-animate>
        <div className="container mx-auto px-4">
          <div className={`grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 transition-all duration-1000 ${isVisible.stats ? 'translate-x-0 opacity-100' : 'translate-x-20 opacity-0'}`}>
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-[#191970] rounded-full flex items-center justify-center mx-auto mb-4">
                  <stat.icon className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                </div>
                <p className="text-2xl sm:text-3xl font-bold text-foreground">{stat.value}</p>
                <p className="text-muted-foreground font-medium">{stat.label}</p>
                <p className="text-muted-foreground text-xs sm:text-sm mt-1">{stat.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-12 sm:py-16" id="features" data-animate>
        <div className="container mx-auto px-4">
          <h2 className={`text-3xl sm:text-4xl font-bold text-foreground text-center mb-8 sm:mb-12 transition-all duration-1000 ${isVisible.features ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
            Unlock Your Potential with Our Features
          </h2>
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 transition-all duration-1000 delay-300 ${isVisible.features ? 'translate-x-0 opacity-100' : '-translate-x-20 opacity-0'}`}>
            {features.map((feature, index) => (
              <Card key={index} className="border-border shadow-md rounded-2xl hover:shadow-lg transition-shadow duration-300 bg-card">
                <CardHeader className="pb-3">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-[#191970] rounded-xl flex items-center justify-center mb-4">
                    <feature.icon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground mb-2">{feature.title}</h3>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-muted-foreground text-sm">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Courses Section */}
      <section className="py-12 sm:py-16 bg-muted/50" id="courses" data-animate>
        <div className="container mx-auto px-4">
          <h2 className={`text-3xl sm:text-4xl font-bold text-foreground text-center mb-8 sm:mb-12 transition-all duration-1000 ${isVisible.courses ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
            Featured Courses
          </h2>
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 transition-all duration-1000 delay-300 ${isVisible.courses ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0'}`}>
            {transformedCourses.slice(0, 6).map(course => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-12 sm:py-16" id="testimonials" data-animate>
        <div className="container mx-auto px-4">
          <h2 className={`text-3xl sm:text-4xl font-bold text-foreground text-center mb-8 sm:mb-12 transition-all duration-1000 ${isVisible.testimonials ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
            What Our Students Say
          </h2>
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 transition-all duration-1000 delay-300 ${isVisible.testimonials ? 'translate-x-0 opacity-100' : 'translate-x-20 opacity-0'}`}>
            {testimonials.map((testimonial, index) => (
              <Card key={index} className="border-border shadow-md rounded-2xl bg-card">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center mb-4">
                    <img 
                      src={testimonial.image || "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face"} 
                      alt={testimonial.name} 
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover mr-3 sm:mr-4" 
                      onError={(e) => {
                        e.currentTarget.src = "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face";
                      }}
                    />
                    <div>
                      <p className="text-foreground font-semibold text-sm sm:text-base">{testimonial.name}</p>
                      <p className="text-muted-foreground text-xs sm:text-sm">{testimonial.title}</p>
                    </div>
                  </div>
                  <div className="flex items-center mb-2">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < (testimonial.rating || 5) 
                            ? 'text-yellow-400 fill-current' 
                            : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-muted-foreground italic text-sm sm:text-base">"{testimonial.quote}"</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action Section */}
      <section className="py-16 sm:py-24 bg-gradient-to-br from-[#191970] to-[#2a2a7a] text-white" id="cta" data-animate>
        <div className="container mx-auto px-4 text-center">
          <h2 className={`text-3xl sm:text-4xl font-bold mb-6 sm:mb-8 transition-all duration-1000 ${isVisible.cta ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
            Ready to Transform Your Career?
          </h2>
          <p className={`text-lg sm:text-xl mb-8 sm:mb-12 max-w-3xl mx-auto transition-all duration-1000 delay-300 ${isVisible.cta ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'} px-4`}>
            Join Tech Bridge Academy today and start learning the skills you need to succeed.
          </p>
          <Button size="lg" onClick={() => {}} className={`bg-white text-[#191970] hover:bg-gray-100 rounded-xl px-6 sm:px-8 py-3 sm:py-4 text-base sm:text-lg font-semibold transition-all duration-1000 delay-500 ${isVisible.cta ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
            Get Started Now
            <ArrowRight className="ml-2 w-4 h-4 sm:w-5 sm:h-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-background border-t border-border py-8 sm:py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div className="col-span-1 sm:col-span-2">
              <div className="flex items-center space-x-3 mb-4">
                <img 
                  src="/lovable-uploads/591107aa-1f55-4406-a7f3-e5eb53346488.png" 
                  alt="Tech Bridge Academy" 
                  className="h-8 sm:h-10 w-auto"
                />
                <span className="text-lg sm:text-xl font-bold text-foreground">Tech Bridge Academy</span>
              </div>
              <p className="text-muted-foreground mb-4 text-sm sm:text-base">
                Best online learning platform in Myanmar. Master new skills and advance your career with our expert-led courses.
              </p>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4 text-foreground">Quick Links</h4>
              <ul className="space-y-2 text-muted-foreground text-sm">
                <li><a href="/courses" className="hover:text-foreground transition-colors">Courses</a></li>
                <li><a href="/about" className="hover:text-foreground transition-colors">About</a></li>
                <li><a href="/contact" className="hover:text-foreground transition-colors">Contact</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4 text-foreground">Support</h4>
              <ul className="space-y-2 text-muted-foreground text-sm">
                <li><a href="/help" className="hover:text-foreground transition-colors">Help Center</a></li>
                <li><a href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</a></li>
                <li><a href="/terms" className="hover:text-foreground transition-colors">Terms of Service</a></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-border mt-6 sm:mt-8 pt-6 sm:pt-8 text-center text-muted-foreground text-sm">
            <p>&copy; 2024 Tech Bridge Academy. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Demo Video Modal */}
      {showDemoModal && demoVideos.length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-2xl p-4 sm:p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg sm:text-xl font-bold text-foreground">Demo Video - {demoVideos[0].title}</h3>
              <Button
                variant="outline"
                onClick={() => setShowDemoModal(false)}
                className="rounded-lg"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div 
              className="w-full"
              dangerouslySetInnerHTML={{ __html: demoVideos[0].embedCode }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Index;
