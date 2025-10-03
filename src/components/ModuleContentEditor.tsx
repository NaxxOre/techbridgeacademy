import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { 
  Edit, 
  Trash2, 
  Plus, 
  Video, 
  FileText, 
  Award, 
  BookOpen, 
  Save,
  X,
  Upload,
  Link as LinkIcon
} from 'lucide-react';
import { Course, Module, VideoContent, FileContent, Assignment, Quiz } from '@/contexts/CourseContext';

interface ModuleContentEditorProps {
  course: Course;
  onUpdateCourse: (updatedCourse: Course) => void;
}

const ModuleContentEditor = ({ course, onUpdateCourse }: ModuleContentEditorProps) => {
  const { toast } = useToast();
  const [editingItem, setEditingItem] = useState<{
    moduleIndex: number;
    type: 'video' | 'file' | 'assignment' | 'quiz';
    itemIndex: number;
  } | null>(null);
  const [editFormData, setEditFormData] = useState<any>({});

  const handleEditStart = (moduleIndex: number, type: string, itemIndex: number, item: any) => {
    setEditingItem({ moduleIndex, type: type as any, itemIndex });
    setEditFormData({ ...item });
  };

  const handleEditSave = () => {
    if (!editingItem) return;

    const updatedCourse = { ...course };
    const module = updatedCourse.modules[editingItem.moduleIndex];

    switch (editingItem.type) {
      case 'video':
        module.videos[editingItem.itemIndex] = editFormData;
        break;
      case 'file':
        module.files[editingItem.itemIndex] = editFormData;
        break;
      case 'assignment':
        module.assignments[editingItem.itemIndex] = editFormData;
        break;
      case 'quiz':
        module.quizzes[editingItem.itemIndex] = editFormData;
        break;
    }

    onUpdateCourse(updatedCourse);
    setEditingItem(null);
    setEditFormData({});

    toast({
      title: "Content Updated",
      description: `${editingItem.type} has been updated successfully.`
    });
  };

  const handleEditCancel = () => {
    setEditingItem(null);
    setEditFormData({});
  };

  const handleDelete = (moduleIndex: number, type: string, itemIndex: number) => {
    const updatedCourse = { ...course };
    const module = updatedCourse.modules[moduleIndex];

    switch (type) {
      case 'video':
        module.videos.splice(itemIndex, 1);
        break;
      case 'file':
        module.files.splice(itemIndex, 1);
        break;
      case 'assignment':
        module.assignments.splice(itemIndex, 1);
        break;
      case 'quiz':
        module.quizzes.splice(itemIndex, 1);
        break;
    }

    onUpdateCourse(updatedCourse);

    toast({
      title: "Content Deleted",
      description: `${type} has been deleted successfully.`
    });
  };

  const renderEditForm = () => {
    if (!editingItem) return null;

    return (
      <Card className="border-2 border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center justify-between">
            Edit {editingItem.type}
            <div className="flex space-x-2">
              <Button size="sm" onClick={handleEditSave} className="bg-green-600 hover:bg-green-700">
                <Save className="w-4 h-4 mr-1" />
                Save
              </Button>
              <Button size="sm" variant="outline" onClick={handleEditCancel}>
                <X className="w-4 h-4 mr-1" />
                Cancel
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Title</label>
            <Input
              value={editFormData.title || ''}
              onChange={(e) => setEditFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Enter title"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Description</label>
            <Textarea
              value={editFormData.description || ''}
              onChange={(e) => setEditFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Enter description"
              rows={3}
            />
          </div>
          
          {editingItem.type === 'video' && (
            <>
              <div>
                <label className="block text-sm font-medium mb-2">Duration (minutes)</label>
                <Input
                  type="number"
                  value={editFormData.duration || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, duration: parseInt(e.target.value) || 0 }))}
                  placeholder="Duration in minutes"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Video URL/Embed Code</label>
                <Textarea
                  value={editFormData.embedCode || editFormData.streamableUrl || ''}
                  onChange={(e) => setEditFormData(prev => ({ 
                    ...prev, 
                    embedCode: e.target.value,
                    streamableUrl: e.target.value 
                  }))}
                  placeholder="Enter video URL or embed code"
                  rows={3}
                />
              </div>
            </>
          )}

          {editingItem.type === 'assignment' && (
            <div>
              <label className="block text-sm font-medium mb-2">Upload Field</label>
              <Input
                value={editFormData.uploadField || ''}
                onChange={(e) => setEditFormData(prev => ({ ...prev, uploadField: e.target.value }))}
                placeholder="Upload field instructions"
              />
            </div>
          )}

          {editingItem.type === 'quiz' && (
            <>
              <div>
                <label className="block text-sm font-medium mb-2">Passing Score (%)</label>
                <Input
                  type="number"
                  value={editFormData.passingScore || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, passingScore: parseInt(e.target.value) || 0 }))}
                  placeholder="Passing score percentage"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Questions</label>
                <div className="space-y-4">
                  {editFormData.questions?.map((question: any, qIndex: number) => (
                    <div key={qIndex} className="border p-4 rounded-lg space-y-3">
                      <Input
                        value={question.question}
                        onChange={(e) => {
                          const newQuestions = [...(editFormData.questions || [])];
                          newQuestions[qIndex].question = e.target.value;
                          setEditFormData(prev => ({ ...prev, questions: newQuestions }));
                        }}
                        placeholder="Question text"
                      />
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Answer Options (Select correct answer):</label>
                        {question.options?.map((option: string, oIndex: number) => (
                          <div key={oIndex} className="flex items-center space-x-2">
                            <input
                              type="radio"
                              name={`question-${qIndex}`}
                              checked={question.correctAnswer === oIndex}
                              onChange={() => {
                                const newQuestions = [...(editFormData.questions || [])];
                                newQuestions[qIndex].correctAnswer = oIndex;
                                setEditFormData(prev => ({ ...prev, questions: newQuestions }));
                              }}
                              className="w-4 h-4"
                            />
                            <Input
                              value={option}
                              onChange={(e) => {
                                const newQuestions = [...(editFormData.questions || [])];
                                newQuestions[qIndex].options[oIndex] = e.target.value;
                                setEditFormData(prev => ({ ...prev, questions: newQuestions }));
                              }}
                              placeholder={`Option ${oIndex + 1}`}
                              className="flex-1"
                            />
                            <span className="text-xs text-gray-500">
                              {question.correctAnswer === oIndex ? '(Correct)' : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {editingItem && renderEditForm()}
      
      {course.modules && course.modules.length > 0 ? (
        <div className="space-y-6">
          {course.modules.map((module, moduleIndex) => (
            <Card key={module.id} className="border-0 shadow-lg rounded-2xl">
              <CardHeader>
                <CardTitle className="text-lg font-bold text-gray-900">
                  Module {moduleIndex + 1}: {module.name}
                </CardTitle>
                <CardDescription>
                  {(module.videos?.length || 0) + 
                   (module.files?.length || 0) + 
                   (module.assignments?.length || 0) + 
                   (module.quizzes?.length || 0)} items • {module.totalDuration || 0}m duration
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="videos" className="space-y-4">
                  <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="videos">
                      <Video className="w-4 h-4 mr-2" />
                      Videos ({module.videos?.length || 0})
                    </TabsTrigger>
                    <TabsTrigger value="files">
                      <FileText className="w-4 h-4 mr-2" />
                      Files ({module.files?.length || 0})
                    </TabsTrigger>
                    <TabsTrigger value="assignments">
                      <Award className="w-4 h-4 mr-2" />
                      Assignments ({module.assignments?.length || 0})
                    </TabsTrigger>
                    <TabsTrigger value="quizzes">
                      <BookOpen className="w-4 h-4 mr-2" />
                      Quizzes ({module.quizzes?.length || 0})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="videos" className="space-y-3">
                    {module.videos && module.videos.length > 0 ? (
                      module.videos.map((video, videoIndex) => (
                        <div key={video.id} className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{video.title}</h4>
                            <p className="text-sm text-gray-600">{video.description}</p>
                            <div className="flex items-center space-x-2 mt-2">
                              <Badge className="bg-blue-100 text-blue-800 text-xs">
                                {video.duration}m
                              </Badge>
                              {video.embedCode && (
                                <Badge className="bg-green-100 text-green-800 text-xs">
                                  <LinkIcon className="w-3 h-3 mr-1" />
                                  Has Embed
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditStart(moduleIndex, 'video', videoIndex, video)}
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDelete(moduleIndex, 'video', videoIndex)}
                              className="rounded-lg text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <Video className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <p>No videos in this module</p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="files" className="space-y-3">
                    {module.files && module.files.length > 0 ? (
                      module.files.map((file, fileIndex) => (
                        <div key={file.id} className="flex items-center justify-between p-4 bg-red-50 rounded-lg border">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{file.title}</h4>
                            <p className="text-sm text-gray-600">{file.description}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditStart(moduleIndex, 'file', fileIndex, file)}
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDelete(moduleIndex, 'file', fileIndex)}
                              className="rounded-lg text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <FileText className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <p>No files in this module</p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="assignments" className="space-y-3">
                    {module.assignments && module.assignments.length > 0 ? (
                      module.assignments.map((assignment, assignmentIndex) => (
                        <div key={assignment.id} className="flex items-center justify-between p-4 bg-purple-50 rounded-lg border">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{assignment.title}</h4>
                            <p className="text-sm text-gray-600">{assignment.description}</p>
                            <p className="text-xs text-gray-500 mt-1">Upload: {assignment.uploadField}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditStart(moduleIndex, 'assignment', assignmentIndex, assignment)}
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDelete(moduleIndex, 'assignment', assignmentIndex)}
                              className="rounded-lg text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <Award className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <p>No assignments in this module</p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="quizzes" className="space-y-3">
                    {module.quizzes && module.quizzes.length > 0 ? (
                      module.quizzes.map((quiz, quizIndex) => (
                        <div key={quiz.id} className="flex items-center justify-between p-4 bg-green-50 rounded-lg border">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{quiz.title}</h4>
                            <p className="text-sm text-gray-600">{quiz.description}</p>
                            <div className="flex items-center space-x-2 mt-2">
                              <Badge className="bg-green-100 text-green-800 text-xs">
                                {quiz.questions?.length || 0} questions
                              </Badge>
                              <Badge className="bg-blue-100 text-blue-800 text-xs">
                                {quiz.passingScore}% to pass
                              </Badge>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditStart(moduleIndex, 'quiz', quizIndex, quiz)}
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDelete(moduleIndex, 'quiz', quizIndex)}
                              className="rounded-lg text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <BookOpen className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <p>No quizzes in this module</p>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardContent className="text-center py-12">
            <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Modules Found</h3>
            <p className="text-gray-600 mb-4">This course doesn't have any modules yet.</p>
            <p className="text-sm text-gray-500">Modules and content need to be created in the course creation process.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ModuleContentEditor;
