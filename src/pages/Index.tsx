import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  GraduationCap,
  Trophy,
  Star,
  BookOpen,
  Clock,
  ArrowRight,
  CheckCircle,
  FileText,
  Calendar,
  Target,
  ChevronsDown
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import CourseCard from '@/components/CourseCard';
import { useCourseContext } from '@/contexts/CourseContext';
import { supabase } from '@/integrations/supabase/client';
import type { SupabaseClient } from '@supabase/supabase-js';

type Testimonial = {
  id?: string | number;
  _key?: string;
  name: string;
  title: string;
  quote: string;
  image?: string;
  created_at?: string;
  rating?: number;
};

type DemoVideo = {
  id: string;
  title: string;
  embed_code: string;
  is_active: boolean;
  created_at: string;
};

const sb = supabase as unknown as SupabaseClient<any>;

const Index = () => {
  const { courses } = useCourseContext();
  const [isVisible, setIsVisible] = useState({
    stats: false,
    features: false,
    courses: false,
    testimonials: false,
    cta: false
  });
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [activeDemo, setActiveDemo] = useState<DemoVideo | null>(null);

  // animationsfixed
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) setIsVisible(prev => ({ ...prev, [entry.target.id]: true }));
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll('[data-animate]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // testimonials
  useEffect(() => {
    const loadReviews = async () => {
      try {
        const { data, error } = await sb
          .from('reviews')
          .select('*')
          .order('created_at', { ascending: false });

        if (error || !data?.length) {
          setTestimonials([
            {
              name: 'Alice Johnson',
              title: 'Web Developer',
              quote:
                'I landed my dream job after completing the Full Stack Web Development course. The hands-on projects were invaluable!',
              image:
                'https://images.unsplash.com/photo-1494790108377-be9c29b2933e?w=150&h=150&fit=crop&crop=face',
              _key: 'default-alice',
              rating: 5
            },
            {
              name: 'Bob Williams',
              title: 'Data Scientist',
              quote:
                'The Python for Data Science course gave me the skills I needed to excel in my career. The instructors were top-notch.',
              image:
                'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face',
              _key: 'default-bob',
              rating: 5
            },
            {
              name: 'Charlie Brown',
              title: 'Marketing Manager',
              quote:
                "The Digital Marketing Mastery course helped me boost my company's online presence. I highly recommend it!",
              image:
                'https://images.unsplash.com/photo-1507038366474-b631f05339e7?w=150&h=150&fit=crop&crop=face',
              _key: 'default-charlie',
              rating: 5
            }
          ]);
        } else {
          setTestimonials(
            data.map((t: any) => ({
              ...t,
              _key: String(t.id ?? `${t.name}-${t.created_at ?? ''}`),
              rating: typeof t.rating === 'number' ? t.rating : 5
            }))
          );
        }
      } catch {
        // ignore and keep defaults
      }
    };
    void loadReviews();
  }, []);

  // demo from DB
  useEffect(() => {
    (async () => {
      const { data, error } = await sb
        .from('demo_videos')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) setActiveDemo(data as DemoVideo);
      else setActiveDemo(null);
    })();
  }, []);

  const stats = useMemo(
    () => [
      { label: 'Courses', value: `${courses.length}+`, icon: BookOpen, description: 'Wide range of professional courses' },
      { label: 'Scheduled Modules', value: 'Detailed', icon: Calendar, description: 'Well-structured learning paths' },
      { label: 'Learning System', value: 'Interactive', icon: Target, description: 'Hands-on practical learning' }
    ],
    [courses.length]
  );

  const transformedCourses = courses.map(course => ({
    _key: course.id,
    id: parseInt(course.id.replace('course-', '')) || Math.floor(Math.random() * 1_000_000_000),
    originalId: course.id,
    title: course.title,
    description: course.description,
    duration: course.duration || 'Duration TBD',
    students: Math.floor(Math.random() * 5000) + 1000,
    rating: 4.5 + Math.random() * 0.5,
    image: course.thumbnailPreview || 'photo-1461749280684-dccba630e2f6',
    level: course.level || 'All levels',
    price: course.price,
    category: course.category,
    thumbnail: course.thumbnailPreview,
    certificate: course.certificate
  }));

  const scrollToDemo = () => {
    const el = document.getElementById('demo');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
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

            <p className="text-lg sm:text-xl md:text-2xl text-blue-100 mb-8 max-w-3xl mx-auto leading-relaxed animate-fade-in px-4">
              Let's shape your future for yourself.
            </p>

            <div className="flex flex-col items-center gap-6 animate-fade-in">
              <Button
                size="lg"
                onClick={scrollToDemo}
                className="bg-white text-[#191970] hover:bg-gray-100 rounded-xl px-6 sm:px-8 py-3 sm:py-4 text-base sm:text-lg font-semibold"
              >
                Start Learning Today
                <ArrowRight className="ml-2 w-4 h-4 sm:w-5 sm:h-5" />
              </Button>

              <div
                className="flex flex-col items-center text-blue-100 cursor-pointer"
                onClick={scrollToDemo}
                aria-label="Scroll to demo video"
              >
                <span className="text-sm mb-1">Scroll down to watch the demo</span>
                <ChevronsDown className="w-7 h-7 animate-bounce" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Demo (DB) */}
      <section id="demo" className="py-12 sm:py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground text-center mb-6 sm:mb-10">
            What is Tech Bridge Academy Myanmar
          </h2>

          {activeDemo ? (
            <div className="max-w-5xl mx-auto rounded-2xl overflow-hidden border bg-card shadow">
              <div className="w-full" dangerouslySetInnerHTML={{ __html: activeDemo.embed_code }} />
              <div className="p-4 text-center text-sm text-muted-foreground">{activeDemo.title}</div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto text-center">
              <Card className="rounded-2xl">
                <CardHeader>
                  <h3 className="text-xl font-semibold">No demo video yet</h3>
                </CardHeader>
                <CardContent className="text-muted-foreground">
                  Check your  <strong>Internet Connection!</strong>.
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </section>

      {/* Stats */}
      <section className="py-8 sm:py-12 bg-background" id="stats" data-animate>
        <div className="container mx-auto px-4">
          <div
            className={`grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 transition-all duration-1000 ${
              isVisible.stats ? 'translate-x-0 opacity-100' : 'translate-x-20 opacity-0'
            }`}
          >
            {stats.map(stat => (
              <div key={stat.label} className="text-center">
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

      {/* Features */}
      <section className="py-12 sm:py-16" id="features" data-animate>
        <div className="container mx-auto px-4">
          <h2
            className={`text-3xl sm:text-4xl font-bold text-foreground text-center mb-8 sm:mb-12 transition-all duration-1000 ${
              isVisible.features ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
            }`}
          >
            Unlock Your Potential with Our Features
          </h2>
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 transition-all duration-1000 delay-300 ${
              isVisible.features ? 'translate-x-0 opacity-100' : '-translate-x-20 opacity-0'
            }`}
          >
            {[
              {
                title: 'Learn from Industry Experts',
                description:
                  'Our courses are taught by experienced professionals who are passionate about sharing their knowledge.',
                icon: GraduationCap
              },
              {
                title: 'Flexible Learning Schedule',
                description: 'Study at your own pace and on your own time. Access course materials 24/7.',
                icon: Clock
              },
              {
                title: 'Hands-on Projects',
                description:
                  'Apply your knowledge with real-world projects and build a portfolio to showcase your skills.',
                icon: FileText
              },
              {
                title: 'Lifetime Access',
                description: 'Get lifetime access to course materials and updates. Keep learning and growing.',
                icon: CheckCircle
              }
            ].map(f => (
              <Card
                key={f.title}
                className="border-border shadow-md rounded-2xl hover:shadow-lg transition-shadow duration-300 bg-card"
              >
                <CardHeader className="pb-3">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-[#191970] rounded-xl flex items-center justify-center mb-4">
                    <f.icon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground mb-2">{f.title}</h3>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-muted-foreground text-sm">{f.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Courses */}
      <section className="py-12 sm:py-16 bg-muted/50" id="courses" data-animate>
        <div className="container mx-auto px-4">
          <h2
            className={`text-3xl sm:py-16 sm:text-4xl font-bold text-foreground text-center mb-8 sm:mb-12 transition-all duration-1000 ${
              isVisible.courses ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
            }`}
          >
            Featured Courses
          </h2>
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 transition-all duration-1000 delay-300 ${
              isVisible.courses ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0'
            }`}
          >
            {transformedCourses.slice(0, 6).map(course => (
              <CourseCard key={course._key} course={course} />
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials / Reviews */}
      <section className="py-12 sm:py-16" id="testimonials" data-animate>
        <div className="container mx-auto px-4">
          <h2
            className={`text-3xl sm:text-4xl font-bold text-foreground text-center mb-8 sm:mb-12 transition-all duration-1000 ${
              isVisible.testimonials ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
            }`}
          >
            What Our Students Say
          </h2>

          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 transition-all duration-1000 delay-300 ${
              isVisible.testimonials ? 'translate-x-0 opacity-100' : 'translate-x-20 opacity-0'
            }`}
          >
            {testimonials.map((t) => (
              <Card key={t._key ?? t.id ?? t.name} className="border-border shadow-md rounded-2xl bg-card">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center mb-4">
                    <img
                      src={
                        t.image ||
                        'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face'
                      }
                      alt={t.name}
                      className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover mr-3 sm:mr-4"
                      onError={(e: any) => {
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face';
                      }}
                    />
                    <div>
                      <p className="text-foreground font-semibold text-sm sm:text-base">{t.name}</p>
                      <p className="text-muted-foreground text-xs sm:text-sm">{t.title}</p>
                    </div>
                  </div>

                  <div className="flex items-center mb-2">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < Math.round(t.rating ?? 5) ? 'text-yellow-400 fill-current' : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>

                  <p className="text-muted-foreground italic text-sm sm:text-base">"{t.quote}"</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 sm:py-24 bg-gradient-to-br from-[#191970] to-[#2a2a7a] text-white" id="cta" data-animate>
        <div className="container mx-auto px-4 text-center">
          <h2
            className={`text-3xl sm:text-4xl font-bold mb-6 sm:mb-8 transition-all duration-1000 ${
              isVisible.cta ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
            }`}
          >
            Ready to Transform Your Career?
          </h2>
          <p
            className={`text-lg sm:text-xl mb-8 sm:mb-12 max-w-3xl mx-auto transition-all duration-1000 delay-300 ${
              isVisible.cta ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
            } px-4`}
          >
            Join Tech Bridge Academy today and start learning the skills you need to succeed.
          </p>
          <Button
            size="lg"
            onClick={() => (window.location.href = '/courses')}
            className={`bg-white text-[#191970] hover:bg-gray-100 rounded-xl px-6 sm:px-8 py-3 sm:py-4 text-base sm:text-lg font-semibold transition-all duration-1000 delay-500 ${
              isVisible.cta ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
            }`}
          >
            Get Started Now
            <ArrowRight className="ml-2 w-4 h-4 sm:w-5 sm:h-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-background border-t border-border py-8 sm:py-12">
        <div className="container mx-auto px-4">
          <div className="border-t border-border mt-6 sm:mt-8 pt-6 sm:pt-8 text-center text-muted-foreground text-sm">
            <p>&copy; 2024 Tech Bridge Academy. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
