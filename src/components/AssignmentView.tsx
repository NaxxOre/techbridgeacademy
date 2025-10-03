import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { FileText, UploadCloud } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface Assignment {
  id: string;
  title: string;
  description: string;
  uploadField: string;
  isLocked?: boolean;
}

interface AssignmentViewProps {
  assignment: Assignment;
  courseId: string;
  courseName: string;
}

const AssignmentView = ({ assignment, courseId, courseName, moduleId }: AssignmentViewProps & { moduleId: string }) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [textSubmission, setTextSubmission] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [fileData, setFileData] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        setFileData(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) {
      toast({
        title: "Please log in",
        description: "You need to be logged in to submit assignments.",
        variant: "destructive"
      });
      return;
    }

    if (assignment.uploadField === 'required' && !uploadedFile) {
      toast({
        title: 'File Required',
        description: 'Please upload a file for this assignment.',
        variant: 'destructive',
      });
      return;
    }

    try {
      let fileUrl = null;

      // Upload file to Supabase Storage if provided
      if (uploadedFile) {
        const fileName = `${user.id}/${assignment.id}/${Date.now()}_${uploadedFile.name}`;
        
        const { error: uploadError } = await supabase.storage
          .from('assignment-submissions')
          .upload(fileName, uploadedFile);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          toast({
            title: 'Upload Error',
            description: 'Failed to upload file. Please try again.',
            variant: 'destructive',
          });
          return;
        }

        // Get public URL for the file
        const { data: urlData } = supabase.storage
          .from('assignment-submissions')
          .getPublicUrl(fileName);
        
        fileUrl = urlData.publicUrl;
      }

      // Save submission to database
      const submissionData = {
        text: textSubmission || '',
        file_url: fileUrl,
        file_name: uploadedFile?.name,
      };

      const { error: dbError } = await supabase
        .from('submissions')
        .insert({
          user_id: user.id,
          course_id: courseId,
          assignment_id: assignment.id,
          submission_data: submissionData,
          type: 'assignment',
          status: 'pending',
          submitted_at: new Date().toISOString(),
        });

      if (dbError) {
        console.error('Database error:', dbError);
        toast({
          title: 'Submission Error',
          description: 'Failed to save submission. Please try again.',
          variant: 'destructive',
        });
        return;
      }

      toast({
        title: "Assignment Submitted",
        description: uploadedFile 
          ? `Your assignment with file "${uploadedFile.name}" has been submitted successfully!`
          : "Your assignment has been submitted successfully!",
      });

      // Clear the form
      setTextSubmission('');
      setUploadedFile(null);
      setFileData(null);
    } catch (error) {
      console.error('Unexpected error:', error);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Card className="border-0 shadow-lg rounded-2xl">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">{assignment.title}</CardTitle>
        <CardDescription>{assignment.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="submissionText">Your Submission</Label>
            <Textarea
              id="submissionText"
              placeholder="Enter your submission here..."
              value={textSubmission}
              onChange={(e) => setTextSubmission(e.target.value)}
              className="rounded-xl"
            />
          </div>

          <div>
            <Label htmlFor="fileUpload">Upload File</Label>
            <Input
              type="file"
              id="fileUpload"
              className="hidden"
              onChange={handleFileChange}
            />
            <Label htmlFor="fileUpload" className="cursor-pointer bg-gray-50 rounded-xl border border-gray-300 p-4 flex items-center justify-between">
              {uploadedFile ? (
                <>
                  <div className="flex items-center">
                    <FileText className="h-4 w-4 mr-2 text-gray-500" />
                    <span>{uploadedFile.name}</span>
                  </div>
                  <span className="text-green-500">Uploaded</span>
                </>
              ) : (
                <>
                  <div className="flex items-center">
                    <UploadCloud className="h-4 w-4 mr-2 text-gray-500" />
                    <span>Choose a file to upload</span>
                  </div>
                  <span className="text-gray-500">No file selected</span>
                </>
              )}
            </Label>
          </div>

          <Button type="submit" className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl">
            Submit Assignment
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default AssignmentView;
