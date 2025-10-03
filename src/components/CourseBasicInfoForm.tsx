
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Upload, X } from 'lucide-react';

interface CourseBasicInfoFormProps {
  courseData: any;
  setCourseData: (data: any) => void;
  onNext: () => void;
}

const CourseBasicInfoForm = ({ courseData, setCourseData, onNext }: CourseBasicInfoFormProps) => {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!courseData.title.trim()) newErrors.title = 'Course title is required';
    if (!courseData.description.trim()) newErrors.description = 'Course description is required';
    if (!courseData.category.trim()) newErrors.category = 'Course category is required';
    if (!courseData.price) newErrors.price = 'Course price is required';
    if (!courseData.weeks || courseData.weeks <= 0) newErrors.weeks = 'Duration must be at least 1 week';
    if (!courseData.batch) newErrors.batch = 'Batch information is required';
    if (!courseData.studentLimit || courseData.studentLimit <= 0) newErrors.studentLimit = 'Student limit must be at least 1';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateForm()) {
      onNext();
    }
  };

  const handleThumbnailUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCourseData(prev => ({
          ...prev,
          thumbnail: file,
          thumbnailPreview: event.target?.result as string
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <Card className="border-0 shadow-lg rounded-2xl">
      <CardHeader>
        <CardTitle className="text-xl font-bold text-gray-900">Basic Course Information</CardTitle>
        <CardDescription>Set up the fundamental details of your course</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course Title *</label>
              <Input
                value={courseData.title}
                onChange={(e) => setCourseData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Full Stack Web Development"
                className={`rounded-xl ${errors.title ? 'border-red-500' : ''}`}
              />
              {errors.title && <p className="text-red-500 text-sm mt-1">{errors.title}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Duration (weeks) *</label>
              <Input
                type="number"
                value={courseData.weeks}
                onChange={(e) => setCourseData(prev => ({ ...prev, weeks: parseInt(e.target.value) || 0 }))}
                placeholder="12"
                min="1"
                className={`rounded-xl ${errors.weeks ? 'border-red-500' : ''}`}
              />
              {errors.weeks && <p className="text-red-500 text-sm mt-1">{errors.weeks}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Student Limit *</label>
              <Input
                type="number"
                value={courseData.studentLimit}
                onChange={(e) => setCourseData(prev => ({ ...prev, studentLimit: parseInt(e.target.value) || 0 }))}
                placeholder="50"
                min="1"
                className={`rounded-xl ${errors.studentLimit ? 'border-red-500' : ''}`}
              />
              {errors.studentLimit && <p className="text-red-500 text-sm mt-1">{errors.studentLimit}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Category *</label>
              <Input
                value={courseData.category}
                onChange={(e) => setCourseData(prev => ({ ...prev, category: e.target.value }))}
                placeholder="Enter or create a new category..."
                className={`rounded-xl ${errors.category ? 'border-red-500' : ''}`}
              />
              {errors.category && <p className="text-red-500 text-sm mt-1">{errors.category}</p>}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Course Thumbnail *</label>
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                {courseData.thumbnailPreview ? (
                  <div className="space-y-2">
                    <img src={courseData.thumbnailPreview} alt="Thumbnail preview" className="w-full h-32 object-cover rounded-lg mx-auto" />
                    <p className="text-sm text-green-600">{courseData.thumbnail?.name}</p>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCourseData(prev => ({ ...prev, thumbnail: null, thumbnailPreview: '' }))}
                      className="rounded-lg"
                    >
                      <X className="w-4 h-4 mr-2" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <>
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500 mb-2">Upload course thumbnail</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleThumbnailUpload}
                      className="hidden"
                      id="thumbnail-upload"
                    />
                    <label htmlFor="thumbnail-upload">
                      <Button type="button" variant="outline" className="rounded-lg cursor-pointer" asChild>
                        <span>Choose Image</span>
                      </Button>
                    </label>
                  </>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Price *</label>
              <Input
                value={courseData.price}
                onChange={(e) => setCourseData(prev => ({ ...prev, price: e.target.value }))}
                placeholder="Free or $99"
                className={`rounded-xl ${errors.price ? 'border-red-500' : ''}`}
              />
              {errors.price && <p className="text-red-500 text-sm mt-1">{errors.price}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Batch *</label>
              <Input
                value={courseData.batch}
                onChange={(e) => setCourseData(prev => ({ ...prev, batch: e.target.value }))}
                placeholder="e.g., Batch 2024-A"
                className={`rounded-xl ${errors.batch ? 'border-red-500' : ''}`}
              />
              {errors.batch && <p className="text-red-500 text-sm mt-1">{errors.batch}</p>}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Course Description *</label>
          <Textarea
            value={courseData.description}
            onChange={(e) => setCourseData(prev => ({ ...prev, description: e.target.value }))}
            placeholder="Provide a detailed description of what this course covers..."
            rows={4}
            className={`rounded-xl ${errors.description ? 'border-red-500' : ''}`}
          />
          {errors.description && <p className="text-red-500 text-sm mt-1">{errors.description}</p>}
        </div>

        <div className="flex justify-end">
          <Button onClick={handleNext} className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl px-8">
            Continue to Media & Settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default CourseBasicInfoForm;
