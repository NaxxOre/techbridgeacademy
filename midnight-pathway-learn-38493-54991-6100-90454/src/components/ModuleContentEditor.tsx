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
  Link as LinkIcon
} from 'lucide-react';
import { Course } from '@/contexts/CourseContext';
import { supabase } from '@/integrations/supabase/client';

interface ModuleContentEditorProps {
  course: Course;
  onUpdateCourse: () => Promise<void>; // refresh hook from parent
}

/** UUID helper that works on HTTP (no secure-context requirement) */
const safeUUID = (): string => {
  const anyCrypto: any = typeof crypto !== 'undefined' ? crypto : undefined;
  if (anyCrypto?.randomUUID) return anyCrypto.randomUUID();

  const bytes =
    anyCrypto?.getRandomValues
      ? anyCrypto.getRandomValues(new Uint8Array(16))
      : Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));

  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const ModuleContentEditor = ({ course, onUpdateCourse }: ModuleContentEditorProps) => {
  const { toast } = useToast();

  const [addingModule, setAddingModule] = useState(false);
  const [newModuleName, setNewModuleName] = useState('');

  const [editingItem, setEditingItem] = useState<{
    moduleIndex: number;
    type: 'video' | 'file' | 'assignment' | 'quiz';
    itemIndex: number;
  } | null>(null);
  const [editFormData, setEditFormData] = useState<any>({});

  /* -------------------------
     DB Helpers
  ------------------------- */

  const addModule = async () => {
    if (!newModuleName.trim()) {
      toast({ title: 'Module name required', variant: 'destructive' });
      return;
    }
    const id = safeUUID();
    const order = (course.modules?.length || 0) + 1;

    const { error } = await supabase.from('modules').insert({
      id,
      course_id: course.id,
      name: newModuleName.trim(),
      module_order: order,
      total_duration: 0,
      is_locked: order > 1, // lock by default after first; adjust as needed
      unlock_requires_approval: false
    });

    if (error) {
      console.error(error);
      toast({ title: 'Failed to add module', description: error.message, variant: 'destructive' });
      return;
    }

    setAddingModule(false);
    setNewModuleName('');
    await onUpdateCourse();
    toast({ title: 'Module added' });
  };

  const addItem = async (
    moduleId: string,
    type: 'video' | 'file' | 'assignment' | 'quiz'
  ) => {
    const id = safeUUID();
    try {
      if (type === 'video') {
        const order =
          ((course.modules.find((m) => m.id === moduleId)?.videos?.length || 0) + 1);
        const { error } = await supabase.from('videos').insert({
          id,
          module_id: moduleId,
          title: 'New Video',
          description: '',
          duration: 1,
          embed_code: '',
          video_order: order,
          is_locked: false
        });
        if (error) throw error;
      } else if (type === 'file') {
        const order =
          ((course.modules.find((m) => m.id === moduleId)?.files?.length || 0) + 1);
        const { error } = await supabase.from('files').insert({
          id,
          module_id: moduleId,
          title: 'New File',
          description: '',
          url: null,
          file_order: order,
          is_locked: false
        });
        if (error) throw error;
      } else if (type === 'assignment') {
        const order =
          ((course.modules.find((m) => m.id === moduleId)?.assignments?.length || 0) + 1);
        const { error } = await supabase.from('assignments').insert({
          id,
          module_id: moduleId,
          title: 'New Assignment',
          description: '',
          upload_field: '', // text-only or leave blank
          assignment_order: order,
          is_locked: false
        });
        if (error) throw error;
      } else if (type === 'quiz') {
        const order =
          ((course.modules.find((m) => m.id === moduleId)?.quizzes?.length || 0) + 1);
        const { error } = await supabase.from('quizzes').insert({
          id,
          module_id: moduleId,
          title: 'New Quiz',
          description: '',
          passing_score: 70,
          quiz_order: order,
          is_locked: false
        });
        if (error) throw error;

        // Add an initial question for convenience
        const qid = safeUUID();
        const { error: qErr } = await supabase.from('quiz_questions').insert({
          id: qid,
          quiz_id: id,
          question: 'Sample question',
          options: ['A', 'B', 'C', 'D'],
          correct_answer: 0,
          question_order: 1
        });
        if (qErr) throw qErr;
      }

      await onUpdateCourse();
      toast({ title: 'Item added' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Add failed', description: e.message, variant: 'destructive' });
    }
  };

  const saveEdit = async () => {
    if (!editingItem) return;

    try {
      if (editingItem.type === 'video') {
        const { error } = await supabase
          .from('videos')
          .update({
            title: editFormData.title,
            description: editFormData.description,
            duration: Number(editFormData.duration) || 0,
            embed_code: editFormData.embedCode || ''
          })
          .eq('id', editFormData.id);
        if (error) throw error;
      } else if (editingItem.type === 'file') {
        const { error } = await supabase
          .from('files')
          .update({
            title: editFormData.title,
            description: editFormData.description,
            url: editFormData.url ?? null
          })
          .eq('id', editFormData.id);
        if (error) throw error;
      } else if (editingItem.type === 'assignment') {
        const { error } = await supabase
          .from('assignments')
          .update({
            title: editFormData.title,
            description: editFormData.description,
            upload_field: editFormData.uploadField || ''
          })
          .eq('id', editFormData.id);
        if (error) throw error;
      } else if (editingItem.type === 'quiz') {
        const { error } = await supabase
          .from('quizzes')
          .update({
            title: editFormData.title,
            description: editFormData.description,
            passing_score: Number(editFormData.passingScore) || 0
          })
          .eq('id', editFormData.id);
        if (error) throw error;

        // Persist questions (replace strategy)
        if (Array.isArray(editFormData.questions)) {
          await supabase.from('quiz_questions').delete().eq('quiz_id', editFormData.id);
          for (let i = 0; i < editFormData.questions.length; i++) {
            const q = editFormData.questions[i];
            await supabase.from('quiz_questions').insert({
              id: q.id || safeUUID(),
              quiz_id: editFormData.id,
              question: q.question,
              options: q.options,
              correct_answer: q.correctAnswer,
              question_order: i + 1
            });
          }
        }
      }

      setEditingItem(null);
      setEditFormData({});
      await onUpdateCourse();
      toast({ title: 'Saved' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Save failed', description: e.message, variant: 'destructive' });
    }
  };

  const deleteItem = async (
    moduleIndex: number,
    type: 'video' | 'file' | 'assignment' | 'quiz',
    id: string
  ) => {
    try {
      if (type === 'video') await supabase.from('videos').delete().eq('id', id);
      if (type === 'file') await supabase.from('files').delete().eq('id', id);
      if (type === 'assignment') await supabase.from('assignments').delete().eq('id', id);
      if (type === 'quiz') {
        await supabase.from('quiz_questions').delete().eq('quiz_id', id);
        await supabase.from('quizzes').delete().eq('id', id);
      }
      await onUpdateCourse();
      toast({ title: 'Deleted' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Delete failed', description: e.message, variant: 'destructive' });
    }
  };

  /* -------------------------
     UI Handlers
  ------------------------- */

  const handleEditStart = (
    moduleIndex: number,
    type: 'video' | 'file' | 'assignment' | 'quiz',
    item: any,
    itemIndex: number
  ) => {
    setEditingItem({ moduleIndex, type, itemIndex });
    setEditFormData({ ...item });
  };

  const renderEditForm = () => {
    if (!editingItem) return null;

    return (
      <Card className="border-2 border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center justify-between">
            Edit {editingItem.type}
            <div className="flex space-x-2">
              <Button size="sm" onClick={saveEdit} className="bg-green-600 hover:bg-green-700">
                <Save className="w-4 h-4 mr-1" />
                Save
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingItem(null);
                  setEditFormData({});
                }}
              >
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
              onChange={(e) => setEditFormData((p: any) => ({ ...p, title: e.target.value }))}
              placeholder="Enter title"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Description</label>
            <Textarea
              value={editFormData.description || ''}
              onChange={(e) => setEditFormData((p: any) => ({ ...p, description: e.target.value }))}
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
                  value={editFormData.duration || 0}
                  onChange={(e) =>
                    setEditFormData((p: any) => ({ ...p, duration: parseInt(e.target.value) || 0 }))
                  }
                  placeholder="Duration in minutes"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Video URL/Embed Code</label>
                <Textarea
                  value={editFormData.embedCode || ''}
                  onChange={(e) => setEditFormData((p: any) => ({ ...p, embedCode: e.target.value }))}
                  placeholder="Enter video URL or embed code"
                  rows={3}
                />
              </div>
            </>
          )}

          {editingItem.type === 'file' && (
            <div>
              <label className="block text-sm font-medium mb-2">File URL</label>
              <Input
                value={editFormData.url || ''}
                onChange={(e) => setEditFormData((p: any) => ({ ...p, url: e.target.value }))}
                placeholder="https://…"
              />
            </div>
          )}

          {editingItem.type === 'assignment' && (
            <div>
              <label className="block text-sm font-medium mb-2">
                Upload Field (leave blank for text/link only)
              </label>
              <Input
                value={editFormData.uploadField || ''}
                onChange={(e) =>
                  setEditFormData((p: any) => ({ ...p, uploadField: e.target.value }))
                }
                placeholder="e.g., 'Upload a ZIP (optional)'"
              />
            </div>
          )}

          {editingItem.type === 'quiz' && (
            <>
              <div>
                <label className="block text-sm font-medium mb-2">Passing Score (%)</label>
                <Input
                  type="number"
                  value={editFormData.passingScore || 0}
                  onChange={(e) =>
                    setEditFormData((p: any) => ({
                      ...p,
                      passingScore: parseInt(e.target.value) || 0
                    }))
                  }
                  placeholder="Passing score percentage"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Questions</label>
                <div className="space-y-4">
                  {(editFormData.questions || []).map((q: any, qIndex: number) => (
                    <div key={q.id || qIndex} className="border p-4 rounded-lg space-y-3">
                      <Input
                        value={q.question}
                        onChange={(e) => {
                          const qs = [...editFormData.questions];
                          qs[qIndex].question = e.target.value;
                          setEditFormData((p: any) => ({ ...p, questions: qs }));
                        }}
                        placeholder="Question text"
                      />
                      <div className="space-y-2">
                        <label className="text-sm font-medium">
                          Answer Options (select the correct one)
                        </label>
                        {q.options.map((opt: string, oIndex: number) => (
                          <div key={oIndex} className="flex items-center space-x-2">
                            <input
                              type="radio"
                              name={`q-${qIndex}`}
                              checked={q.correctAnswer === oIndex}
                              onChange={() => {
                                const qs = [...editFormData.questions];
                                qs[qIndex].correctAnswer = oIndex;
                                setEditFormData((p: any) => ({ ...p, questions: qs }));
                              }}
                              className="w-4 h-4"
                            />
                            <Input
                              value={opt}
                              onChange={(e) => {
                                const qs = [...editFormData.questions];
                                qs[qIndex].options[oIndex] = e.target.value;
                                setEditFormData((p: any) => ({ ...p, questions: qs }));
                              }}
                              placeholder={`Option ${oIndex + 1}`}
                              className="flex-1"
                            />
                            <span className="text-xs text-gray-500">
                              {q.correctAnswer === oIndex ? '(Correct)' : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    const qs = [...(editFormData.questions || [])];
                    qs.push({
                      id: safeUUID(),
                      question: 'New question',
                      options: ['A', 'B', 'C', 'D'],
                      correctAnswer: 0
                    });
                    setEditFormData((p: any) => ({ ...p, questions: qs }));
                  }}
                >
                  <Plus className="w-4 h-4 mr-1" /> Add Question
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Add module */}
      <Card className="border-0 shadow-md rounded-2xl">
        <CardContent className="py-4 flex items-center gap-2">
          {!addingModule ? (
            <Button onClick={() => setAddingModule(true)} className="rounded-xl">
              <Plus className="w-4 h-4 mr-1" />
              Add Module
            </Button>
          ) : (
            <>
              <Input
                value={newModuleName}
                onChange={(e) => setNewModuleName(e.target.value)}
                placeholder="Module name"
                className="max-w-sm"
              />
              <Button onClick={addModule} className="rounded-xl">
                Save
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setAddingModule(false);
                  setNewModuleName('');
                }}
                className="rounded-xl"
              >
                Cancel
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {editingItem && renderEditForm()}

      {course.modules && course.modules.length > 0 ? (
        <div className="space-y-6">
          {course.modules.map((module, moduleIndex) => (
            <Card key={module.id} className="border-0 shadow-lg rounded-2xl">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-gray-900">
                      Module {moduleIndex + 1}: {module.name}
                    </CardTitle>
                    <CardDescription>
                      {(module.videos?.length || 0) +
                        (module.files?.length || 0) +
                        (module.assignments?.length || 0) +
                        (module.quizzes?.length || 0)}{' '}
                      items • {module.totalDuration || 0}m duration
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl"
                      onClick={() => addItem(module.id, 'video')}
                    >
                      <Plus className="w-4 h-4 mr-1" /> Video
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl"
                      onClick={() => addItem(module.id, 'file')}
                    >
                      <Plus className="w-4 h-4 mr-1" /> File
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl"
                      onClick={() => addItem(module.id, 'assignment')}
                    >
                      <Plus className="w-4 h-4 mr-1" /> Assignment
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl"
                      onClick={() => addItem(module.id, 'quiz')}
                    >
                      <Plus className="w-4 h-4 mr-1" /> Quiz
                    </Button>
                  </div>
                </div>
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

                  {/* Videos */}
                  <TabsContent value="videos" className="space-y-3">
                    {module.videos && module.videos.length > 0 ? (
                      module.videos.map((video, videoIndex) => (
                        <div
                          key={video.id}
                          className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border"
                        >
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
                              onClick={() => handleEditStart(moduleIndex, 'video', video, videoIndex)}
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => deleteItem(moduleIndex, 'video', video.id)}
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

                  {/* Files */}
                  <TabsContent value="files" className="space-y-3">
                    {module.files && module.files.length > 0 ? (
                      module.files.map((file, fileIndex) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between p-4 bg-red-50 rounded-lg border"
                        >
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{file.title}</h4>
                            <p className="text-sm text-gray-600">{file.description}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditStart(moduleIndex, 'file', file, fileIndex)}
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => deleteItem(moduleIndex, 'file', file.id)}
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

                  {/* Assignments */}
                  <TabsContent value="assignments" className="space-y-3">
                    {module.assignments && module.assignments.length > 0 ? (
                      module.assignments.map((assignment, assignmentIndex) => (
                        <div
                          key={assignment.id}
                          className="flex items-center justify-between p-4 bg-purple-50 rounded-lg border"
                        >
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{assignment.title}</h4>
                            <p className="text-sm text-gray-600">{assignment.description}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              Upload: {assignment.uploadField || '—'}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleEditStart(moduleIndex, 'assignment', assignment, assignmentIndex)
                              }
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => deleteItem(moduleIndex, 'assignment', assignment.id)}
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

                  {/* Quizzes */}
                  <TabsContent value="quizzes" className="space-y-3">
                    {module.quizzes && module.quizzes.length > 0 ? (
                      module.quizzes.map((quiz, quizIndex) => (
                        <div
                          key={quiz.id}
                          className="flex items-center justify-between p-4 bg-green-50 rounded-lg border"
                        >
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
                              onClick={() => handleEditStart(moduleIndex, 'quiz', quiz, quizIndex)}
                              className="rounded-lg"
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => deleteItem(moduleIndex, 'quiz', quiz.id)}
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
            <p className="text-sm text-gray-500">Click “Add Module” above to create your first one.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ModuleContentEditor;
