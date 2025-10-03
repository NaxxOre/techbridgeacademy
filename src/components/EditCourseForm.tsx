
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Save, X } from 'lucide-react';
import { Course } from '@/contexts/CourseContext';

interface EditCourseFormProps {
  course: Course;
  onClose: () => void;
  onUpdate: (updatedCourse: Course) => void;
}

const EditCourseForm = ({ course, onClose, onUpdate }: EditCourseFormProps) => {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    title: course.title,
    description: course.description,
    duration: course.duration,
    level: 'Beginner to Advanced',
    category: course.category,
    status: course.status,
    price: course.price,
    overview: course.overview,
    whatYouLearn: course.whatYouLearn.join('\n'),
    requirements: course.requirements.join('\n')
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const updatedCourse: Course = {
      ...course,
      title: formData.title,
      description: formData.description,
      duration: formData.duration,
      category: formData.category,
      status: formData.status as 'draft' | 'published',
      price: formData.price,
      overview: formData.overview,
      whatYouLearn: formData.whatYouLearn.split('\n').filter(item => item.trim() !== ''),
      requirements: formData.requirements.split('\n').filter(item => item.trim() !== '')
    };
    
    console.log('Updating course:', { id: course.id, ...updatedCourse });
    onUpdate(updatedCourse);
    
    toast({
      title: "Course updated successfully!",
      description: "The course has been updated with your changes."
    });

    onClose();
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Card className="border-0 shadow-lg rounded-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-bold text-gray-900">Edit Course Details</CardTitle>
            <CardDescription>Modify course information and settings</CardDescription>
          </div>
          <Button variant="outline" onClick={onClose} className="rounded-lg">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Course Title *
                </label>
                <Input
                  value={formData.title}
                  onChange={(e) => handleInputChange('title', e.target.value)}
                  required
                  className="rounded-xl"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Duration *
                </label>
                <Input
                  value={formData.duration}
                  onChange={(e) => handleInputChange('duration', e.target.value)}
                  placeholder="e.g., 12 weeks, 3 months, 40 hours"
                  required
                  className="rounded-xl"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category *
                </label>
                <Input
                  value={formData.category}
                  onChange={(e) => handleInputChange('category', e.target.value)}
                  placeholder="e.g., Web Development, Data Science"
                  required
                  className="rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status *
                </label>
                <Select value={formData.status} onValueChange={(value) => handleInputChange('status', value)}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Price
                </label>
                <Input
                  value={formData.price}
                  onChange={(e) => handleInputChange('price', e.target.value)}
                  placeholder="e.g., Free, $29, $99"
                  className="rounded-xl"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Level
                </label>
                <Input
                  value={formData.level}
                  onChange={(e) => handleInputChange('level', e.target.value)}
                  placeholder="e.g., Beginner, Intermediate, Advanced"
                  className="rounded-xl"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description *
            </label>
            <Textarea
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              rows={3}
              required
              className="rounded-xl"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Course Overview
            </label>
            <Textarea
              value={formData.overview}
              onChange={(e) => handleInputChange('overview', e.target.value)}
              rows={4}
              placeholder="Provide a detailed overview of the course..."
              className="rounded-xl"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                What You'll Learn (one per line)
              </label>
              <Textarea
                value={formData.whatYouLearn}
                onChange={(e) => handleInputChange('whatYouLearn', e.target.value)}
                rows={5}
                placeholder="Master React fundamentals&#10;Build modern web applications&#10;Deploy to production"
                className="rounded-xl"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Requirements (one per line)
              </label>
              <Textarea
                value={formData.requirements}
                onChange={(e) => handleInputChange('requirements', e.target.value)}
                rows={5}
                placeholder="Basic HTML knowledge&#10;JavaScript fundamentals&#10;Computer with internet access"
                className="rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3">
            <Button type="button" variant="outline" onClick={onClose} className="rounded-xl">
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl px-8"
            >
              <Save className="w-4 h-4 mr-2" />
              Save Changes
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default EditCourseForm;
