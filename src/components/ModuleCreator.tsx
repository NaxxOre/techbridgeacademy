import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { Plus, X, Video, FileText, BookOpen, Upload, Save, Link, HelpCircle } from 'lucide-react';
import { Module, VideoContent, FileContent, Assignment, Quiz, QuizQuestion } from '@/contexts/CourseContext';

interface ModuleCreatorProps {
  onComplete: (module: Module) => void;
  onCancel: () => void;
}

const ModuleCreator = ({ onComplete, onCancel }: ModuleCreatorProps) => {
  const { toast } = useToast();
  const [moduleName, setModuleName] = useState('');
  const [videos, setVideos] = useState<VideoContent[]>([]);
  const [files, setFiles] = useState<FileContent[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [showVideoForm, setShowVideoForm] = useState(false);
  const [showFileForm, setShowFileForm] = useState(false);
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [showQuizForm, setShowQuizForm] = useState(false);

  const [currentVideo, setCurrentVideo] = useState<Partial<VideoContent>>({
    title: '',
    description: '',
    file: null,
    duration: 10, // Default 10 minutes
    embedCode: '',
  });

  const [currentFile, setCurrentFile] = useState<Partial<FileContent>>({
    title: '',
    description: '',
    file: null,
  });

  const [currentAssignment, setCurrentAssignment] = useState<Partial<Assignment>>({
    title: '',
    description: '',
    uploadField: '',
  });

  const [currentQuiz, setCurrentQuiz] = useState<Partial<Quiz>>({
    title: '',
    description: '',
    questions: [],
    passingScore: 70,
  });

  const [currentQuestion, setCurrentQuestion] = useState<Partial<QuizQuestion>>({
    question: '',
    options: ['', '', '', ''],
    correctAnswer: 0,
  });

  const validateScreenPalEmbed = (embedCode: string): boolean => {
    // Check if it's a ScreenPal embed or valid ID
    return embedCode.includes('sp-embed-player') || 
           embedCode.includes('screenpal.com') || 
           /^[a-zA-Z0-9_-]+$/.test(embedCode.trim());
  };

  const createScreenPalEmbed = (input: string): string => {
    let screenpalId = '';
    
    if (input.includes('data-id=')) {
      // Full embed code
      const match = input.match(/data-id="([^"]+)"/);
      screenpalId = match ? match[1] : '';
    } else if (input.includes('screenpal.com/player/')) {
      // URL format
      const match = input.match(/screenpal\.com\/player\/([^?]+)/);
      screenpalId = match ? match[1] : '';
    } else if (/^[a-zA-Z0-9_-]+$/.test(input.trim())) {
      // Just the ID
      screenpalId = input.trim();
    }
    
    return screenpalId ? 
      `<div class="sp-embed-player" data-id="${screenpalId}"><script src="https://go.screenpal.com/player/appearance/${screenpalId}"></script><iframe width="100%" height="100%" style="border:0;" scrolling="no" src="https://go.screenpal.com/player/${screenpalId}?width=100%&height=100%&ff=1&title=0" allowfullscreen="true"></iframe></div>` :
      input;
  };

  const handleEmbedCodeChange = (embedCode: string) => {
    const processedEmbed = createScreenPalEmbed(embedCode);
    setCurrentVideo(prev => ({ ...prev, embedCode: processedEmbed }));
    
    if (validateScreenPalEmbed(embedCode)) {
      toast({
        title: "ScreenPal video added!",
        description: "ScreenPal video embed has been validated and processed."
      });
    } else if (embedCode.length > 0) {
      toast({
        title: "Invalid ScreenPal input",
        description: "Please enter a valid ScreenPal ID, URL, or embed code.",
        variant: "destructive"
      });
    }
  };

  const handleDocumentFileUpload = (file: File) => {
    setCurrentFile(prev => ({ ...prev, file }));
    
    toast({
      title: "File uploaded!",
      description: `${file.name} has been uploaded.`
    });
  };

  const addVideo = () => {
    if (currentVideo.title && currentVideo.description && currentVideo.embedCode && validateScreenPalEmbed(currentVideo.embedCode)) {
      const newVideo: VideoContent = {
        id: crypto.randomUUID(),
        title: currentVideo.title,
        description: currentVideo.description,
        file: null,
        duration: currentVideo.duration || 10,
        embedCode: currentVideo.embedCode,
      };
      setVideos(prev => [...prev, newVideo]);
      setCurrentVideo({ title: '', description: '', file: null, duration: 10, embedCode: '' });
      setShowVideoForm(false);
      toast({
        title: "ScreenPal video added!",
        description: "ScreenPal video has been added to the module."
      });
    } else {
      toast({
        title: "Missing information",
        description: "Please fill in all fields with a valid ScreenPal ID or embed code.",
        variant: "destructive"
      });
    }
  };

  const addFile = () => {
    if (currentFile.title && currentFile.description && currentFile.file) {
      const newFile: FileContent = {
        id: crypto.randomUUID(),
        title: currentFile.title,
        description: currentFile.description,
        file: currentFile.file,
      };
      setFiles(prev => [...prev, newFile]);
      setCurrentFile({ title: '', description: '', file: null });
      setShowFileForm(false);
      toast({
        title: "File added!",
        description: "File has been added to the module."
      });
    }
  };

  const addAssignment = () => {
    if (currentAssignment.title && currentAssignment.description && currentAssignment.uploadField) {
      const newAssignment: Assignment = {
        id: crypto.randomUUID(),
        title: currentAssignment.title,
        description: currentAssignment.description,
        uploadField: currentAssignment.uploadField,
      };
      setAssignments(prev => [...prev, newAssignment]);
      setCurrentAssignment({ title: '', description: '', uploadField: '' });
      setShowAssignmentForm(false);
      toast({
        title: "Assignment added!",
        description: "Assignment has been added to the module."
      });
    }
  };

  const addQuestionToQuiz = () => {
    if (currentQuestion.question && currentQuestion.options?.every(opt => opt.trim() !== '')) {
      const newQuestion: QuizQuestion = {
        id: crypto.randomUUID(),
        question: currentQuestion.question,
        options: currentQuestion.options || ['', '', '', ''],
        correctAnswer: currentQuestion.correctAnswer || 0,
      };
      
      setCurrentQuiz(prev => ({
        ...prev,
        questions: [...(prev.questions || []), newQuestion]
      }));
      
      setCurrentQuestion({
        question: '',
        options: ['', '', '', ''],
        correctAnswer: 0,
      });
      
      toast({
        title: "Question added!",
        description: "Question has been added to the quiz."
      });
    } else {
      toast({
        title: "Missing information",
        description: "Please fill in the question and all answer options.",
        variant: "destructive"
      });
    }
  };

  const addQuiz = () => {
    if (currentQuiz.title && currentQuiz.description && currentQuiz.questions && currentQuiz.questions.length > 0) {
      const newQuiz: Quiz = {
        id: crypto.randomUUID(),
        title: currentQuiz.title,
        description: currentQuiz.description,
        questions: currentQuiz.questions,
        passingScore: currentQuiz.passingScore || 70,
      };
      setQuizzes(prev => [...prev, newQuiz]);
      setCurrentQuiz({ title: '', description: '', questions: [], passingScore: 70 });
      setShowQuizForm(false);
      toast({
        title: "Quiz created!",
        description: "Quiz has been added to the module."
      });
    } else {
      toast({
        title: "Missing information",
        description: "Please fill in quiz details and add at least one question.",
        variant: "destructive"
      });
    }
  };

  const removeVideo = (id: string) => {
    setVideos(prev => prev.filter(video => video.id !== id));
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(file => file.id !== id));
  };

  const removeAssignment = (id: string) => {
    setAssignments(prev => prev.filter(assignment => assignment.id !== id));
  };

  const removeQuiz = (id: string) => {
    setQuizzes(prev => prev.filter(quiz => quiz.id !== id));
  };

  const removeQuestionFromQuiz = (questionId: string) => {
    setCurrentQuiz(prev => ({
      ...prev,
      questions: prev.questions?.filter(q => q.id !== questionId) || []
    }));
  };

  const finishModule = () => {
    if (!moduleName.trim()) {
      toast({
        title: "Module name required",
        description: "Please enter a module name.",
        variant: "destructive"
      });
      return;
    }

    const totalDuration = videos.reduce((total, video) => total + video.duration, 0);
    
    const module: Module = {
      id: crypto.randomUUID(),
      name: moduleName,
      videos,
      files,
      assignments,
      quizzes,
      totalDuration,
    };

    onComplete(module);
  };

  return (
    <Card className="border-2 border-blue-200 rounded-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-bold text-gray-900">Create Module</CardTitle>
          <Button variant="outline" onClick={onCancel} className="rounded-lg">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Module Name *</label>
          <Input
            value={moduleName}
            onChange={(e) => setModuleName(e.target.value)}
            placeholder="Enter module name"
            className="rounded-xl"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => setShowVideoForm(true)}
            className="rounded-lg"
          >
            <Video className="w-4 h-4 mr-2" />
            Add Video
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowFileForm(true)}
            className="rounded-lg"
          >
            <FileText className="w-4 h-4 mr-2" />
            Add File
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowAssignmentForm(true)}
            className="rounded-lg"
          >
            <BookOpen className="w-4 h-4 mr-2" />
            Add Assignment
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowQuizForm(true)}
            className="rounded-lg"
          >
            <HelpCircle className="w-4 h-4 mr-2" />
            Add Quiz
          </Button>
        </div>

        {/* Video Form */}
        {showVideoForm && (
          <Card className="border border-blue-200">
            <CardHeader>
              <CardTitle className="text-sm">Add Video</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                value={currentVideo.title || ''}
                onChange={(e) => setCurrentVideo(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Video title"
                className="rounded-xl"
              />
              <Textarea
                value={currentVideo.description || ''}
                onChange={(e) => setCurrentVideo(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Video description"
                className="rounded-xl"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Duration (minutes) *</label>
                <Input
                  type="number"
                  min="1"
                  value={currentVideo.duration || 10}
                  onChange={(e) => setCurrentVideo(prev => ({ ...prev, duration: parseInt(e.target.value) || 10 }))}
                  placeholder="Enter video duration in minutes"
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">ScreenPal Video *</label>
                <div className="flex items-start space-x-2">
                  <Video className="w-5 h-5 text-blue-500 mt-3 flex-shrink-0" />
                  <Textarea
                    value={currentVideo.embedCode || ''}
                    onChange={(e) => handleEmbedCodeChange(e.target.value)}
                    placeholder='Paste full ScreenPal embed code or just the ID (e.g., cTjbjin2YXv)'
                    className="rounded-xl flex-1 min-h-[80px] font-mono text-sm"
                    rows={3}
                  />
                </div>
                {currentVideo.embedCode && validateScreenPalEmbed(currentVideo.embedCode) && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                    <p className="text-sm text-green-600 flex items-center">
                      <Video className="w-4 h-4 mr-2" />
                      Valid ScreenPal video detected
                    </p>
                  </div>
                )}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs text-blue-600">
                    <strong>Supported formats:</strong><br/>
                    • ScreenPal ID: cTjbjin2YXv<br/>
                    • ScreenPal URL: https://go.screenpal.com/player/cTjbjin2YXv<br/>
                    • Full embed code with sp-embed-player div
                  </p>
                </div>
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowVideoForm(false)} className="rounded-lg">
                  Cancel
                </Button>
                <Button onClick={addVideo} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg">
                  Add Video
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* File Form */}
        {showFileForm && (
          <Card className="border border-green-200">
            <CardHeader>
              <CardTitle className="text-sm">Add File</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                value={currentFile.title || ''}
                onChange={(e) => setCurrentFile(prev => ({ ...prev, title: e.target.value }))}
                placeholder="File title"
                className="rounded-xl"
              />
              <Textarea
                value={currentFile.description || ''}
                onChange={(e) => setCurrentFile(prev => ({ ...prev, description: e.target.value }))}
                placeholder="File description"
                className="rounded-xl"
              />
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-4 text-center">
                {currentFile.file ? (
                  <p className="text-sm text-green-600">{currentFile.file.name}</p>
                ) : (
                  <>
                    <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">Upload document or ZIP file</p>
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip"
                  className="hidden"
                  id="file-upload"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleDocumentFileUpload(file);
                  }}
                />
                <label htmlFor="file-upload">
                  <Button type="button" variant="outline" size="sm" className="rounded-lg cursor-pointer mt-2" asChild>
                    <span>Choose File</span>
                  </Button>
                </label>
                <p className="text-xs text-gray-500 mt-2">
                  Supported formats: PDF, DOC, DOCX, PPT, PPTX, TXT, ZIP
                </p>
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowFileForm(false)} className="rounded-lg">
                  Cancel
                </Button>
                <Button onClick={addFile} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg">
                  Add File
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Assignment Form */}
        {showAssignmentForm && (
          <Card className="border border-orange-200">
            <CardHeader>
              <CardTitle className="text-sm">Add Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                value={currentAssignment.title || ''}
                onChange={(e) => setCurrentAssignment(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Assignment title"
                className="rounded-xl"
              />
              <Textarea
                value={currentAssignment.description || ''}
                onChange={(e) => setCurrentAssignment(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Assignment description"
                className="rounded-xl"
              />
              <Input
                value={currentAssignment.uploadField || ''}
                onChange={(e) => setCurrentAssignment(prev => ({ ...prev, uploadField: e.target.value }))}
                placeholder="Upload field description (e.g., 'Submit your project source code as ZIP file')"
                className="rounded-xl"
              />
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowAssignmentForm(false)} className="rounded-lg">
                  Cancel
                </Button>
                <Button onClick={addAssignment} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg">
                  Add Assignment
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quiz Form */}
        {showQuizForm && (
          <Card className="border border-purple-200">
            <CardHeader>
              <CardTitle className="text-sm">Add Quiz</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                value={currentQuiz.title || ''}
                onChange={(e) => setCurrentQuiz(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Quiz title"
                className="rounded-xl"
              />
              <Textarea
                value={currentQuiz.description || ''}
                onChange={(e) => setCurrentQuiz(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Quiz description"
                className="rounded-xl"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Passing Score (%)</label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={currentQuiz.passingScore || 70}
                  onChange={(e) => setCurrentQuiz(prev => ({ ...prev, passingScore: parseInt(e.target.value) || 70 }))}
                  className="rounded-xl"
                />
              </div>

              {/* Add Question Section */}
              <div className="border-t pt-4">
                <h4 className="font-medium mb-3">Add Question</h4>
                <Input
                  value={currentQuestion.question || ''}
                  onChange={(e) => setCurrentQuestion(prev => ({ ...prev, question: e.target.value }))}
                  placeholder="Enter question"
                  className="rounded-xl mb-3"
                />
                
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {currentQuestion.options?.map((option, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <input
                        type="radio"
                        name="correctAnswer"
                        checked={currentQuestion.correctAnswer === index}
                        onChange={() => setCurrentQuestion(prev => ({ ...prev, correctAnswer: index }))}
                        className="text-green-600"
                      />
                      <Input
                        value={option}
                        onChange={(e) => {
                          const newOptions = [...(currentQuestion.options || ['', '', '', ''])];
                          newOptions[index] = e.target.value;
                          setCurrentQuestion(prev => ({ ...prev, options: newOptions }));
                        }}
                        placeholder={`Option ${index + 1}`}
                        className="rounded-lg flex-1"
                      />
                    </div>
                  ))}
                </div>
                
                <Button
                  type="button"
                  onClick={addQuestionToQuiz}
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Question
                </Button>
              </div>

              {/* Show added questions */}
              {currentQuiz.questions && currentQuiz.questions.length > 0 && (
                <div className="border-t pt-4">
                  <h4 className="font-medium mb-3">Questions ({currentQuiz.questions.length})</h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {currentQuiz.questions.map((question, index) => (
                      <div key={question.id} className="flex items-center justify-between bg-purple-50 p-2 rounded-lg">
                        <div className="flex-1">
                          <p className="text-sm font-medium">{index + 1}. {question.question}</p>
                          <p className="text-xs text-green-600">
                            ✓ {question.options[question.correctAnswer]}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => removeQuestionFromQuiz(question.id)}
                          className="rounded-lg ml-2"
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowQuizForm(false)} className="rounded-lg">
                  Cancel
                </Button>
                <Button onClick={addQuiz} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-lg">
                  Add Quiz
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Content Lists */}
        <div className="space-y-4">
          {videos.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Videos ({videos.length})</h4>
              <div className="space-y-2">
                {videos.map((video) => (
                  <div key={video.id} className="flex items-center justify-between bg-blue-50 p-3 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{video.title}</p>
                      <p className="text-xs text-gray-600">{video.duration} minutes</p>
                      {video.embedCode && (
                        <p className="text-xs text-blue-600 flex items-center mt-1">
                          <Link className="w-3 h-3 mr-1" />
                          Video embed code added
                        </p>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeVideo(video.id)}
                      className="rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {files.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Files ({files.length})</h4>
              <div className="space-y-2">
                {files.map((file) => (
                  <div key={file.id} className="flex items-center justify-between bg-green-50 p-3 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{file.title}</p>
                      <p className="text-xs text-gray-600">{file.file?.name}</p>
                      {file.file?.name.endsWith('.zip') && (
                        <p className="text-xs text-blue-600">ZIP Archive</p>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeFile(file.id)}
                      className="rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {assignments.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Assignments ({assignments.length})</h4>
              <div className="space-y-2">
                {assignments.map((assignment) => (
                  <div key={assignment.id} className="flex items-center justify-between bg-orange-50 p-3 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{assignment.title}</p>
                      <p className="text-xs text-gray-600">{assignment.uploadField}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeAssignment(assignment.id)}
                      className="rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {quizzes.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-900 mb-2">Quizzes ({quizzes.length})</h4>
              <div className="space-y-2">
                {quizzes.map((quiz) => (
                  <div key={quiz.id} className="flex items-center justify-between bg-purple-50 p-3 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{quiz.title}</p>
                      <p className="text-xs text-gray-600">{quiz.questions.length} questions • {quiz.passingScore}% to pass</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeQuiz(quiz.id)}
                      className="rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Finish Module Button */}
        <div className="flex justify-end">
          <Button
            onClick={finishModule}
            className="bg-green-600 hover:bg-green-700 text-white rounded-xl"
          >
            <Save className="w-4 h-4 mr-2" />
            Finish Setting Module
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default ModuleCreator;
