import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Play,
  FileText,
  BookOpen,
  Clock,
  Lock,
  CheckCircle,
  AlertTriangle,
  Video,
  File as FileIcon,
  HelpCircle,
  Download,
  Menu,
  X,
  ExternalLink
} from 'lucide-react';
import { Course, Module } from '@/contexts/CourseContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { useCourseContext } from '@/contexts/CourseContext';
import { useIsMobile, useIsTablet } from '@/hooks/use-mobile';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface CourseLearningViewProps {
  course: Course;
}

const CourseLearningView = ({ course: initialCourse }: CourseLearningViewProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { getCourse } = useCourseContext();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const [course, setCourse] = useState(initialCourse);
  const [currentVideo, setCurrentVideo] = useState(course.modules[0]?.videos[0] || null);
  const [currentFile, setCurrentFile] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const handleCourseUpdate = () => {
      const updatedCourse = getCourse(course.id);
      if (updatedCourse) setCourse(updatedCourse);
    };
    window.addEventListener('courseUpdated', handleCourseUpdate);
    return () => window.removeEventListener('courseUpdated', handleCourseUpdate);
  }, [course.id, getCourse]);

  useEffect(() => {
    if (isMobile && sidebarOpen) {
      const handleClickOutside = (e: MouseEvent) => {
        const sidebar = document.getElementById('course-sidebar');
        const trigger = document.getElementById('sidebar-trigger');
        if (sidebar && !sidebar.contains(e.target as Node) &&
            trigger && !trigger.contains(e.target as Node)) {
          setSidebarOpen(false);
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isMobile, sidebarOpen]);

  const [submissionStatuses, setSubmissionStatuses] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchSubmissionStatuses = async () => {
      if (!user) return;
      const { data, error } = await supabase
        .from('submissions')
        .select('assignment_id, status')
        .eq('course_id', course.id)
        .eq('user_id', user.id);
      if (error) return;
      const statusMap: Record<string, string> = {};
      data?.forEach((sub: any) => { statusMap[sub.assignment_id] = sub.status; });
      setSubmissionStatuses(statusMap);
    };
    fetchSubmissionStatuses();
  }, [course.id, user]);

  const getSubmissionStatus = (assignmentId: string) => submissionStatuses[assignmentId] || null;

  const canAccessModule = (module: Module, index: number) => {
    if (index === 0) return true;
    if (!course.moduleUnlockSystem) return true;
    const prev = course.modules[index - 1];
    if (!prev) return true;

    const hasAssignments = prev.assignments?.length > 0;
    const hasQuizzes = prev.quizzes?.length > 0;

    if (hasAssignments) {
      for (const a of prev.assignments) if (getSubmissionStatus(a.id) !== 'approved') return false;
    }
    if (hasQuizzes) {
      for (const q of prev.quizzes) if (getSubmissionStatus(q.id) !== 'approved') return false;
    }
    return true;
  };

  const handleVideoClick = (video: any, moduleIndex: number) => {
    const module = course.modules[moduleIndex];
    const isAccessible = canAccessModule(module, moduleIndex);
    if (video.isLocked || !isAccessible) {
      toast({ title: 'Content Locked', description: 'Complete the previous module to unlock this content.', variant: 'destructive' });
      return;
    }
    setCurrentVideo(video);
    setCurrentFile(null);
    if (isMobile) setSidebarOpen(false);
  };

  const handleFileClick = (file: any, moduleIndex: number) => {
    const module = course.modules[moduleIndex];
    const isAccessible = canAccessModule(module, moduleIndex);
    if (file.isLocked || !isAccessible) {
      toast({ title: 'Content Locked', description: 'Complete the previous module to unlock this content.', variant: 'destructive' });
      return;
    }
    setCurrentFile(file);
    setCurrentVideo(null);
    if (isMobile) setSidebarOpen(false);
  };

  const openOrDownloadFile = (file: any, moduleIndex: number) => {
    const module = course.modules[moduleIndex];
    const isAccessible = canAccessModule(module, moduleIndex);
    if (file.isLocked || !isAccessible) {
      toast({ title: 'Content Locked', description: 'Complete the previous module to unlock this content.', variant: 'destructive' });
      return;
    }

    if (file?.url) {
      // Open external link in new tab
      window.open(file.url, '_blank', 'noopener,noreferrer');
      toast({ title: 'Opening source', description: 'The resource opened in a new tab.' });
    } else if (file.file) {
      // Download uploaded file
      const url = URL.createObjectURL(file.file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.title || 'download';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: 'Download Started', description: `${file.title} is being downloaded.` });
    } else {
      toast({ title: 'File Info', description: `${file.title} - ${file.description}` });
    }
  };

  const getContentIcon = (type: string, isLocked: boolean) => {
    if (isLocked) return <Lock className="w-4 h-4 text-gray-400" />;
    switch (type) {
      case 'video': return <Video className="w-4 h-4 text-blue-600" />;
      case 'assignment': return <BookOpen className="w-4 h-4 text-purple-600" />;
      case 'quiz': return <HelpCircle className="w-4 h-4 text-orange-600" />;
      case 'file': return <FileIcon className="w-4 h-4 text-gray-600" />;
      default: return <FileText className="w-4 h-4 text-gray-600" />;
    }
  };

  const formatDuration = (duration: number) => duration >= 60
    ? `${Math.floor(duration / 60)}h${duration % 60 ? ` ${duration % 60}m` : ''}`
    : `${duration}m`;

  const isScreenPalVideo = (embedCode: string) => embedCode && (embedCode.includes('sp-embed-player') || embedCode.includes('screenpal.com'));

  const modifyIframeForResponsive = (embedCode: string) => {
    const iframeMatch = embedCode.match(/<iframe[^>]*>/i);
    if (!iframeMatch) return embedCode;
    const iframe = iframeMatch[0];
    const modified = iframe
      .replace(/style="[^"]*"/gi, '')
      .replace(/width="[^"]*"/gi, '')
      .replace(/height="[^"]*"/gi, '')
      .replace(/<iframe/i, '<iframe class="w-full h-full absolute inset-0" style="border:0"');
    return embedCode.replace(/<iframe[^>]*>/i, modified);
  };

  const renderVideoPlayer = () => {
    if (!currentVideo) {
      return (
        <div className="w-full h-full flex items-center justify-center text-white">
          <div className="text-center">
            <Video className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">Select a video to play</p>
          </div>
        </div>
      );
    }
    if (currentVideo.embedCode && isScreenPalVideo(currentVideo.embedCode)) {
      return (
        <div className="relative w-full h-full">
          <div
            className="w-full h-full"
            style={{ position: 'relative', width: '100%', height: '100%' }}
            dangerouslySetInnerHTML={{
              __html: currentVideo.embedCode.replace(
                /style="[^"]*"/g,
                'style="border:0;width:100%;height:100%;position:absolute;top:0;left:0;"'
              ).replace(
                /<div class="sp-embed-player"[^>]*>/g,
                '<div class="sp-embed-player" style="width:100%;height:100%;position:relative;"'
              )
            }}
          />
        </div>
      );
    }
    if (currentVideo.embedCode) {
      const modifiedEmbedCode = modifyIframeForResponsive(currentVideo.embedCode);
      return <div className="relative w-full h-full" dangerouslySetInnerHTML={{ __html: modifiedEmbedCode }} />;
    }
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-400 via-orange-500 to-orange-600">
        <div className="text-center text-white">
          <div className="w-16 h-16 mx-auto mb-4 bg-white/20 rounded-full flex items-center justify-center">
            <Play className="w-8 h-8 ml-1" />
          </div>
          <h3 className="text-xl font-semibold mb-2">{currentVideo.title}</h3>
          <p className="text-white/80">Click to play video</p>
        </div>
      </div>
    );
  };

  const renderFileViewer = () => {
    if (!currentFile) {
      return (
        <div className="w-full h-full flex items-center justify-center text-white">
          <div className="text-center">
            <FileIcon className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">Select a file to view</p>
          </div>
        </div>
      );
    }

    const moduleIndex = course.modules.findIndex(m => m.files?.some((f: any) => f.id === currentFile.id));

    const isLink = !!currentFile.url;
    const primaryAction = () => openOrDownloadFile(currentFile, moduleIndex);

    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-400 via-gray-500 to-gray-600">
        <div className="text-center text-white p-8">
          <div className="w-24 h-24 mx-auto mb-6 bg-white/20 rounded-full flex items-center justify-center">
            <FileIcon className="w-12 h-12" />
          </div>
          <h3 className="text-2xl font-semibold mb-2">{currentFile.title}</h3>
          <p className="text-white/80 mb-6 max-w-md mx-auto">{currentFile.description}</p>
          <Button onClick={primaryAction} className="bg-white text-gray-800 hover:bg-gray-100">
            {isLink ? (
              <>
                <ExternalLink className="w-4 h-4 mr-2" />
                Get Source
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Download File
              </>
            )}
          </Button>
        </div>
      </div>
    );
  };

  const renderMainContent = () => (currentFile ? renderFileViewer() : renderVideoPlayer());

  const renderSidebar = () => (
    <div className={`${isMobile ? `fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-white shadow-lg transform transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : 'translate-x-full'}` : isTablet ? 'w-72' : 'w-80'}`} id="course-sidebar">
      {isMobile && (
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Course Content</h2>
          <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </Button>
        </div>
      )}

      <Card className="border-0 shadow-sm h-full">
        {!isMobile && (
          <CardHeader className="pb-3">
            <CardTitle className="text-xl font-bold text-gray-900">Course Content</CardTitle>
          </CardHeader>
        )}
        <CardContent className={`${isMobile ? 'p-4' : 'p-0'} ${isMobile ? 'h-full overflow-y-auto' : ''} space-y-4`}>
          {course.modules.map((module, moduleIndex) => {
            const isAccessible = canAccessModule(module, moduleIndex);
            const totalLessons =
              (module.videos?.length || 0) +
              (module.files?.length || 0) +
              (module.assignments?.length || 0) +
              (module.quizzes?.length || 0);

            return (
              <div key={module.id} className="border-b border-gray-100 last:border-b-0">
                <div className={`${isAccessible ? 'bg-gray-50' : 'bg-red-50'} px-4 py-3`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">{module.name}</h3>
                      <div className="flex items-center space-x-3 text-xs text-gray-500 mt-1">
                        <span className="flex items-center"><BookOpen className="w-3 h-3 mr-1" />{totalLessons} lessons</span>
                        <span className="flex items-center"><Clock className="w-3 h-3 mr-1" />{formatDuration(module.totalDuration)}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-medium text-gray-600">Module {moduleIndex + 1}</span>
                      {!isAccessible && <div className="flex items-center text-xs text-red-600 mt-1"><Lock className="w-3 h-3 mr-1" />Locked</div>}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2 space-y-1">
                  {module.videos?.map((video) => {
                    const submissionStatus = getSubmissionStatus(video.id);
                    const isSelected = currentVideo?.id === video.id;
                    return (
                      <div
                        key={video.id}
                        className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${
                          video.isLocked || !isAccessible ? 'opacity-60 cursor-not-allowed' : isSelected ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => handleVideoClick(video, moduleIndex)}
                      >
                        <div className="flex items-center space-x-2 flex-1 min-w-0">
                          {getContentIcon('video', video.isLocked || !isAccessible)}
                          <div className="flex-1 min-w-0">
                            <h4 className={`text-sm font-medium truncate ${video.isLocked || !isAccessible ? 'text-gray-400' : 'text-gray-900'}`}>{video.title}</h4>
                            <p className="text-xs text-gray-500">{formatDuration(video.duration)}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 flex-shrink-0">
                          <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded border border-blue-200">video</span>
                          {submissionStatus === 'completed' && <CheckCircle className="w-4 h-4 text-green-600" />}
                        </div>
                      </div>
                    );
                  })}

                  {module.files?.map((file) => {
                    const isSelected = currentFile?.id === file.id;
                    const isLink = !!file.url;
                    return (
                      <div
                        key={file.id}
                        className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${
                          file.isLocked || !isAccessible ? 'opacity-60 cursor-not-allowed' : isSelected ? 'bg-gray-50 border border-gray-200' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => handleFileClick(file, moduleIndex)}
                      >
                        <div className="flex items-center space-x-2 flex-1 min-w-0">
                          {getContentIcon('file', file.isLocked || !isAccessible)}
                          <div className="flex-1 min-w-0">
                            <h4 className={`text-sm font-medium truncate ${file.isLocked || !isAccessible ? 'text-gray-400' : 'text-gray-900'}`}>{file.title}</h4>
                            <p className="text-xs text-gray-500 truncate">{file.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 flex-shrink-0">
                          <span className={`px-2 py-1 ${isLink ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-700 border-gray-200'} text-xs rounded border`}>
                            {isLink ? 'link' : 'document'}
                          </span>
                          {!file.isLocked && isAccessible && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => { e.stopPropagation(); openOrDownloadFile(file, moduleIndex); }}
                              className="h-6 w-6 p-0"
                              title={isLink ? 'Open source' : 'Download'}
                            >
                              {isLink ? <ExternalLink className="w-3 h-3 text-blue-600" /> : <Download className="w-3 h-3 text-gray-600" />}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {module.assignments.map((assignment) => {
                    const submissionStatus = getSubmissionStatus(assignment.id);
                    return (
                      <div
                        key={assignment.id}
                        className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${
                          assignment.isLocked || !isAccessible ? 'opacity-60 cursor-not-allowed' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => {
                          const isAccessible2 = canAccessModule(module, moduleIndex);
                          if (assignment.isLocked || !isAccessible2) {
                            toast({ title: 'Assignment Locked', description: 'Complete the previous module first.', variant: 'destructive' });
                            return;
                          }
                          navigate(`/course/${course.id}/assignment/${assignment.id}`);
                        }}
                      >
                        <div className="flex items-center space-x-2 flex-1 min-w-0">
                          {getContentIcon('assignment', assignment.isLocked || !isAccessible)}
                          <div className="flex-1 min-w-0">
                            <h4 className={`text-sm font-medium truncate ${assignment.isLocked || !isAccessible ? 'text-gray-400' : 'text-gray-900'}`}>{assignment.title}</h4>
                            <p className="text-xs text-gray-500">2h</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 flex-shrink-0">
                          <span className="px-2 py-1 bg-purple-50 text-purple-700 text-xs rounded border border-purple-200">assignment</span>
                          {submissionStatus && (
                            <Badge className={`text-xs ${submissionStatus === 'approved'
                                ? 'bg-green-100 text-green-800'
                                : submissionStatus === 'rejected'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-yellow-100 text-yellow-800'}`}>
                              {submissionStatus}
                            </Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {module.quizzes?.map((quiz) => {
                    const submissionStatus = getSubmissionStatus(quiz.id);
                    return (
                      <div
                        key={quiz.id}
                        className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${
                          quiz.isLocked || !isAccessible ? 'opacity-60 cursor-not-allowed' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => {
                          const isAccessible2 = canAccessModule(module, moduleIndex);
                          if (quiz.isLocked || !isAccessible2) {
                            toast({ title: 'Quiz Locked', description: 'Complete the previous module first.', variant: 'destructive' });
                            return;
                          }
                          navigate(`/course/${course.id}/assignment/${quiz.id}`);
                        }}
                      >
                        <div className="flex items-center space-x-2 flex-1 min-w-0">
                          {getContentIcon('quiz', quiz.isLocked || !isAccessible)}
                          <div className="flex-1 min-w-0">
                            <h4 className={`text-sm font-medium truncate ${quiz.isLocked || !isAccessible ? 'text-gray-400' : 'text-gray-900'}`}>{quiz.title}</h4>
                            <p className="text-xs text-gray-500">{quiz.questions?.length || 0} questions</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 flex-shrink-0">
                          <span className="px-2 py-1 bg-orange-50 text-orange-700 text-xs rounded border border-orange-200">quiz</span>
                          {submissionStatus && (
                            <Badge className={`text-xs ${submissionStatus === 'approved'
                                ? 'bg-green-100 text-green-800'
                                : submissionStatus === 'rejected'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-yellow-100 text-yellow-800'}`}>
                              {submissionStatus}
                            </Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {isMobile && (
        <div className="bg-white border-b p-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold truncate flex-1 mr-4">{course.title}</h1>
          <Button variant="outline" size="sm" onClick={() => setSidebarOpen(true)} id="sidebar-trigger">
            <Menu className="w-4 h-4 mr-2" />
            Content
          </Button>
        </div>
      )}

      <div className={`${isMobile ? 'flex flex-col' : 'flex gap-6 max-w-7xl mx-auto p-4'}`}>
        <div className={`${isMobile ? 'flex-1' : 'flex-1'}`}>
          <div className={`bg-black rounded-lg relative overflow-hidden ${isMobile ? 'aspect-video mx-4 mt-4' : 'aspect-video'}`}>
            {renderMainContent()}
          </div>

          {(currentVideo || currentFile) && (
            <div className={`${isMobile ? 'p-4' : 'mt-4'}`}>
              <div className="flex items-center gap-2 text-sm text-gray-600 mb-2 flex-wrap">
                <Clock className="w-4 h-4 flex-shrink-0" />
                <span>{currentVideo ? formatDuration(currentVideo.duration) : (currentFile?.url ? 'Link' : 'Document')}</span>
                {currentVideo && (
                  <>
                    <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">VdoCipher Video</span>
                    <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded text-xs">HD</span>
                  </>
                )}
                {currentFile && (
                  <span className={`px-2 py-1 rounded text-xs ${currentFile.url ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>
                    {currentFile.url ? 'Link' : 'Document'}
                  </span>
                )}
              </div>
              <h2 className={`${isMobile ? 'text-xl' : 'text-2xl'} font-bold text-gray-900`}>
                {currentVideo ? currentVideo.title : currentFile?.title}
              </h2>
              {currentFile && <p className="text-gray-600 mt-2">{currentFile.description}</p>}
            </div>
          )}
        </div>

        {!isMobile && renderSidebar()}
      </div>

      {isMobile && renderSidebar()}
      {isMobile && sidebarOpen && <div className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={() => setSidebarOpen(false)} />}
    </div>
  );
};

export default CourseLearningView;
