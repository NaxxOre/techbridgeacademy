import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  CheckCircle, 
  Lock, 
  PlayCircle, 
  BookOpen, 
  FileText, 
  HelpCircle,
  Clock,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { useState } from 'react';
import { Course, Step, Week } from '@/types/course';

interface RoadmapViewProps {
  course: Course;
}

const RoadmapView = ({ course }: RoadmapViewProps) => {
  const [expandedWeeks, setExpandedWeeks] = useState<number[]>([]);

  const toggleWeek = (weekId: number) => {
    setExpandedWeeks(prev => 
      prev.includes(weekId) 
        ? prev.filter(id => id !== weekId)
        : [...prev, weekId]
    );
  };

  const getStepIcon = (step: Step) => {
    if (step.status === 'completed') {
      return <CheckCircle className="w-5 h-5 text-green-600" />;
    }
    if (step.status === 'locked') {
      return <Lock className="w-5 h-5 text-gray-400" />;
    }
    
    switch (step.type) {
      case 'lesson':
        return <PlayCircle className="w-5 h-5 text-[#191970]" />;
      case 'quiz':
        return <HelpCircle className="w-5 h-5 text-[#191970]" />;
      case 'assignment':
        return <FileText className="w-5 h-5 text-[#191970]" />;
      default:
        return <BookOpen className="w-5 h-5 text-[#191970]" />;
    }
  };

  const getWeekBadgeColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'current':
        return 'bg-blue-100 text-blue-800';
      case 'locked':
        return 'bg-gray-100 text-gray-600';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  if (!course.roadmap) {
    return (
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardContent className="p-8 text-center">
          <p className="text-gray-600">Roadmap not available for this course.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-lg rounded-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-bold text-gray-900">
              {course.title}
            </CardTitle>
            <p className="text-gray-600 mt-2">
              Next: {course.nextLesson}
            </p>
          </div>
          <Badge className="bg-[#191970] text-white px-4 py-2 rounded-xl">
            {course.progress}% Complete
          </Badge>
        </div>
        <Progress value={course.progress} className="h-3 mt-4" />
      </CardHeader>

      <CardContent className="space-y-4">
        {course.roadmap.weeks.map((week) => {
          const isExpanded = expandedWeeks.includes(week.id);
          const completedSteps = week.steps.filter(s => s.status === 'completed').length;
          
          return (
            <div key={week.id} className="border border-gray-200 rounded-2xl overflow-hidden">
              <div 
                className="p-4 bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                onClick={() => toggleWeek(week.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-500" />
                    )}
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        Week {week.id}: {week.title}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {completedSteps}/{week.steps.length} lessons completed
                      </p>
                    </div>
                  </div>
                  <Badge className={`${getWeekBadgeColor(week.status)} border-0 rounded-lg capitalize`}>
                    {week.status}
                  </Badge>
                </div>
              </div>

              {isExpanded && (
                <div className="p-4 space-y-3 bg-white">
                  {week.steps.map((step) => (
                    <div 
                      key={step.id}
                      className={`flex items-center justify-between p-3 rounded-xl border ${
                        step.status === 'current' 
                          ? 'border-[#191970] bg-blue-50' 
                          : 'border-gray-200'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        {getStepIcon(step)}
                        <div>
                          <h4 className={`font-medium ${
                            step.status === 'locked' ? 'text-gray-400' : 'text-gray-900'
                          }`}>
                            {step.title}
                          </h4>
                          <p className="text-sm text-gray-500 capitalize">
                            {step.type}
                          </p>
                        </div>
                      </div>
                      
                      {step.status === 'current' && (
                        <Button 
                          size="sm" 
                          className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg"
                        >
                          Continue
                        </Button>
                      )}
                      
                      {step.status === 'completed' && (
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="border-green-200 text-green-700 hover:bg-green-50 rounded-lg"
                        >
                          Review
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};

export default RoadmapView;
