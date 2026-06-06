import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Navbar from '@/components/Navbar';
import { Award, Users, BookOpen, Globe, Target, Heart } from 'lucide-react';

const highlights = [
  { title: 'Available for All Myanmar Nationalities', icon: Users, accent: 'bg-blue-100 text-blue-600' },
  { title: 'Offer Free Courses', icon: BookOpen, accent: 'bg-green-100 text-green-600' },
  { title: '95% Success Rate', icon: Award, accent: 'bg-purple-100 text-purple-600' },
  { title: 'Built for the Digital Future', icon: Globe, accent: 'bg-orange-100 text-orange-600' },
];

const values = [
  {
    title: 'Accessibility',
    description: 'Education should be available to everyone, regardless of background, location, or financial situation.',
    icon: Award,
    accent: 'bg-blue-600',
  },
  {
    title: 'Growth',
    description: 'We believe learning should help people move forward and stay ready for future opportunities.',
    icon: Users,
    accent: 'bg-green-600',
  },
  {
    title: 'Community',
    description: 'We want to build a supportive learning environment where people can learn, share, and grow together.',
    icon: Heart,
    accent: 'bg-red-500',
  },
  {
    title: 'Relevance',
    description: 'Our focus is on modern skills and practical knowledge that match today’s digital era.',
    icon: Globe,
    accent: 'bg-orange-500',
  },
];

const About = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar onOpenAuth={() => {}} />

      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">About Our Platform</h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            We are building a learning platform that helps people across Myanmar gain practical knowledge and real
            digital skills for today&apos;s fast-changing world.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 mb-16">
          <Card className="border-0 shadow-lg rounded-2xl">
            <CardHeader>
              <div className="flex items-center mb-4">
                <Target className="w-8 h-8 text-blue-600 mr-3" />
                <CardTitle className="text-2xl font-bold">Our Mission</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 leading-relaxed">
                To make quality education accessible for everyone in Myanmar, so no one is left behind in the rapidly
                evolving technology era. We aim to help learners build modern skills, grow with confidence, and prepare
                for real opportunities in the digital future.
              </p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg rounded-2xl">
            <CardHeader>
              <div className="flex items-center mb-4">
                <Heart className="w-8 h-8 text-red-500 mr-3" />
                <CardTitle className="text-2xl font-bold">Our Vision</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 leading-relaxed">
                To become a trusted learning platform for Myanmar, connecting people with modern education, practical
                skills, and a strong learning community that supports personal growth, career development, and
                innovation.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-gray-900 mb-12">Platform Highlights</h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-16">
          {highlights.map(({ title, icon: Icon, accent }) => (
            <div key={title} className="text-center">
              <div className={`rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4 ${accent}`}>
                <Icon className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
            </div>
          ))}
        </div>

        <Card className="border-0 shadow-lg rounded-2xl mb-16">
          <CardHeader>
            <CardTitle className="text-3xl font-bold text-center mb-8">Our Story</CardTitle>
          </CardHeader>
          <CardContent className="prose prose-lg max-w-none">
            <div className="space-y-6 text-gray-600">
              <p>
                Founded in 2024, our platform began with a simple goal: to make learning more accessible, practical,
                and meaningful for people in Myanmar.
              </p>
              <p>
                As technology continues to grow rapidly, many students and young learners risk being left behind without
                the right guidance and learning resources. We created this platform to help close that gap by offering
                education that is easier to access, easier to understand, and more relevant to today&apos;s world.
              </p>
              <p>
                What started as a small initiative focused on digital and technical learning is growing into a broader
                learning space for students, beginners, and future professionals. We want to support learners not only
                in gaining knowledge, but also in building confidence for the future.
              </p>
              <p>
                Today, we continue working to create a platform where learners across Myanmar can study, improve
                themselves, and move forward with the modern world.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-gray-900 mb-12">Our Core Values</h2>
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-8">
            {values.map(({ title, description, icon: Icon, accent }) => (
              <div key={title} className="text-center">
                <div className={`${accent} rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4`}>
                  <Icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">{title}</h3>
                <p className="text-gray-600">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default About;
