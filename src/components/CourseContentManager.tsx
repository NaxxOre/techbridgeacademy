
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Video, FileText, HelpCircle, Edit, Trash2, Upload, Calendar, X } from 'lucide-react';

const CourseContentManager = () => {
  const { toast } = useToast();
  const [selectedCourse, setSelectedCourse] = useState('');
  const [showAddContent, setShowAddContent] = useState(false);
  const [showAddWeek, setShowAddWeek] = useState(false);
  const [editingWeek, setEditingWeek] = useState(null);
  const [newContent, setNewContent] = useState({
    title: '',
    type: 'lesson',
    description: '',
    week: '1',
    file: null
  });
  const [newWeek, setNewWeek] = useState({
    title: '',
    description: ''
  });

  // Mock course data
  const courses = [
    { id: 1, title: "Full Stack Web Development" },
    { id: 2, title: "Python for Data Science" },
    { id: 3, title: "Mobile App Development" }
  ];

  // Mock content structure with enhanced data
  const [courseContent, setCourseContent] = useState({
    weeks: [
      {
        id: 1,
        title: "Week 1: HTML & CSS Foundations",
        description: "Learn the fundamentals of web development",
        content: [
          { id: 1, title: "Introduction to HTML", type: "lesson", duration: "15 min", file: "intro.mp4" },
          { id: 2, title: "CSS Basics", type: "lesson", duration: "20 min", file: "css-basics.mp4" },
          { id: 3, title: "HTML Quiz", type: "quiz", duration: "10 min", file: null }
        ]
      },
      {
        id: 2,
        title: "Week 2: JavaScript Fundamentals",
        description: "Dive into JavaScript programming",
        content: [
          { id: 4, title: "Variables and Data Types", type: "lesson", duration: "25 min", file: "variables.mp4" },
          { id: 5, title: "Functions and Scope", type: "lesson", duration: "30 min", file: "functions.mp4" },
          { id: 6, title: "JavaScript Project", type: "assignment", duration: "2 hours", file: "project.pdf" }
        ]
      }
    ]
  });

  const handleAddContent = () => {
    console.log('Adding content:', newContent);
    
    toast({
      title: "Content added successfully!",
      description: "The new content has been added to the course."
    });

    setNewContent({
      title: '',
      type: 'lesson',
      description: '',
      week: '1',
      file: null
    });
    setShowAddContent(false);
  };

  const handleAddWeek = () => {
    const newWeekData = {
      id: courseContent.weeks.length + 1,
      title: newWeek.title,
      description: newWeek.description,
      content: []
    };

    setCourseContent(prev => ({
      weeks: [...prev.weeks, newWeekData]
    }));

    toast({
      title: "Week added successfully!",
      description: "A new week has been added to the course."
    });

    setNewWeek({ title: '', description: '' });
    setShowAddWeek(false);
  };

  const handleEditWeek = (weekId) => {
    const week = courseContent.weeks.find(w => w.id === weekId);
    setNewWeek({
      title: week.title,
      description: week.description
    });
    setEditingWeek(weekId);
    setShowAddWeek(true);
  };

  const handleUpdateWeek = () => {
    setCourseContent(prev => ({
      weeks: prev.weeks.map(week => 
        week.id === editingWeek 
          ? { ...week, title: newWeek.title, description: newWeek.description }
          : week
      )
    }));

    toast({
      title: "Week updated successfully!",
      description: "The week has been updated."
    });

    setNewWeek({ title: '', description: '' });
    setEditingWeek(null);
    setShowAddWeek(false);
  };

  const handleDeleteWeek = (weekId) => {
    setCourseContent(prev => ({
      weeks: prev.weeks.filter(week => week.id !== weekId)
    }));

    toast({
      title: "Week deleted successfully!",
      description: "The week and all its content have been removed."
    });
  };

  const handleDeleteContent = (weekId, contentId) => {
    setCourseContent(prev => ({
      weeks: prev.weeks.map(week => 
        week.id === weekId 
          ? { ...week, content: week.content.filter(item => item.id !== contentId) }
          : week
      )
    }));

    toast({
      title: "Content deleted successfully!",
      description: "The content item has been removed."
    });
  };

  const getContentIcon = (type: string) => {
    switch (type) {
      case 'lesson':
        return <Video className="w-4 h-4 text-blue-500" />;
      case 'quiz':
        return <HelpCircle className="w-4 h-4 text-green-500" />;
      case 'assignment':
        return <FileText className="w-4 h-4 text-purple-500" />;
      default:
        return <FileText className="w-4 h-4 text-gray-500" />;
    }
  };

  const getContentTypeColor = (type: string) => {
    switch (type) {
      case 'lesson':
        return 'bg-blue-100 text-blue-800';
      case 'quiz':
        return 'bg-green-100 text-green-800';
      case 'assignment':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Course Selection */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Course Content Management</CardTitle>
          <CardDescription>Manage lessons, quizzes, assignments, and course structure</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Course
              </label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Choose a course to manage" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id.toString()}>
                      {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end space-x-2">
              <Button
                onClick={() => setShowAddWeek(true)}
                disabled={!selectedCourse}
                variant="outline"
                className="rounded-xl"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Week
              </Button>
              <Button
                onClick={() => setShowAddContent(!showAddContent)}
                disabled={!selectedCourse}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Content
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Week Form */}
      {showAddWeek && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold text-gray-900">
                {editingWeek ? 'Edit Week' : 'Add New Week'}
              </CardTitle>
              <Button variant="outline" onClick={() => {
                setShowAddWeek(false);
                setEditingWeek(null);
                setNewWeek({ title: '', description: '' });
              }} className="rounded-lg">
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Week Title
                </label>
                <Input
                  value={newWeek.title}
                  onChange={(e) => setNewWeek(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Week 3: Advanced React Concepts"
                  className="rounded-xl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Week Description
                </label>
                <Textarea
                  value={newWeek.description}
                  onChange={(e) => setNewWeek(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Brief description of what students will learn this week"
                  rows={3}
                  className="rounded-xl"
                />
              </div>
              <div className="flex justify-end space-x-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAddWeek(false);
                    setEditingWeek(null);
                    setNewWeek({ title: '', description: '' });
                  }}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  onClick={editingWeek ? handleUpdateWeek : handleAddWeek}
                  className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
                >
                  {editingWeek ? 'Update Week' : 'Add Week'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Content Form */}
      {showAddContent && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold text-gray-900">Add New Content</CardTitle>
              <Button variant="outline" onClick={() => setShowAddContent(false)} className="rounded-lg">
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Content Title
                </label>
                <Input
                  value={newContent.title}
                  onChange={(e) => setNewContent(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter content title"
                  className="rounded-xl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Content Type
                </label>
                <Select
                  value={newContent.type}
                  onValueChange={(value) => setNewContent(prev => ({ ...prev, type: value }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lesson">Video Lesson</SelectItem>
                    <SelectItem value="quiz">Quiz</SelectItem>
                    <SelectItem value="assignment">Assignment</SelectItem>
                    <SelectItem value="file">File/Document</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Week
                </label>
                <Select
                  value={newContent.week}
                  onValueChange={(value) => setNewContent(prev => ({ ...prev, week: value }))}
                >
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {courseContent.weeks.map((week) => (
                      <SelectItem key={week.id} value={week.id.toString()}>
                        {week.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Upload File
                </label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-4 text-center">
                  <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500 mb-2">Upload video, document, or quiz file</p>
                  <Button type="button" variant="outline" className="rounded-lg" size="sm">
                    Choose File
                  </Button>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <Textarea
                value={newContent.description}
                onChange={(e) => setNewContent(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter content description"
                rows={3}
                className="rounded-xl"
              />
            </div>
            <div className="flex justify-end space-x-3 mt-6">
              <Button
                variant="outline"
                onClick={() => setShowAddContent(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                onClick={handleAddContent}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
              >
                Add Content
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Course Content Display */}
      {selectedCourse && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-gray-900">Course Structure</CardTitle>
            <CardDescription>Manage weeks and content for the selected course</CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="space-y-4">
              {courseContent.weeks.map((week) => (
                <AccordionItem key={week.id} value={`week-${week.id}`} className="border border-gray-200 rounded-xl px-4">
                  <AccordionTrigger className="text-left font-semibold text-gray-900 hover:no-underline">
                    <div className="flex items-center justify-between w-full mr-4">
                      <div>
                        <div className="flex items-center space-x-3">
                          <span>{week.title}</span>
                          <Badge variant="secondary" className="rounded-lg">
                            {week.content.length} items
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 font-normal mt-1">{week.description}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditWeek(week.id);
                          }}
                          className="rounded-lg"
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteWeek(week.id);
                          }}
                          className="rounded-lg text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pt-4">
                    <div className="space-y-3">
                      {week.content.map((item) => (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                          <div className="flex items-center space-x-3">
                            {getContentIcon(item.type)}
                            <div>
                              <h4 className="font-medium text-gray-900">{item.title}</h4>
                              <div className="flex items-center space-x-2 mt-1">
                                <Badge className={`text-xs rounded-lg ${getContentTypeColor(item.type)}`}>
                                  {item.type}
                                </Badge>
                                {item.duration && (
                                  <span className="text-sm text-gray-500">{item.duration}</span>
                                )}
                                {item.file && (
                                  <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                    {item.file}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button size="sm" variant="outline" className="rounded-lg">
                              <Edit className="w-3 h-3" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => handleDeleteContent(week.id, item.id)}
                              className="rounded-lg text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                      {week.content.length === 0 && (
                        <div className="text-center py-8 text-gray-500">
                          No content added to this week yet
                        </div>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CourseContentManager;
