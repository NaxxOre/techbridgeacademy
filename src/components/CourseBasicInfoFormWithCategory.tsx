
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';

interface CourseBasicInfoProps {
  formData: {
    title: string;
    description: string;
    category: string;
    price: string;
    weeks: number;
    certificate: boolean;
    studentLimit: number;
    overview: string;
  };
  onChange: (field: string, value: any) => void;
}

const CourseBasicInfoFormWithCategory = ({ formData, onChange }: CourseBasicInfoProps) => {
  return (
    <Card className="border-0 shadow-lg rounded-2xl">
      <CardHeader>
        <CardTitle className="text-xl font-bold text-gray-900">Basic Course Information</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="title">Course Title *</Label>
            <Input
              id="title"
              placeholder="Enter course title..."
              value={formData.title}
              onChange={(e) => onChange('title', e.target.value)}
              className="rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category *</Label>
            <Input
              id="category"
              placeholder="Enter or create a new category (e.g., Web Development, Data Science)"
              value={formData.category}
              onChange={(e) => onChange('category', e.target.value)}
              className="rounded-xl"
            />
            <p className="text-xs text-gray-500">
              Type a category name. Popular categories: Web Development, Data Science, Mobile Development, Design, DevOps, Programming, Business
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Course Description *</Label>
          <Textarea
            id="description"
            placeholder="Brief description of your course..."
            value={formData.description}
            onChange={(e) => onChange('description', e.target.value)}
            className="min-h-[100px] rounded-xl"
          />
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <Label htmlFor="price">Price</Label>
            <Input
              id="price"
              placeholder="Free or $99"
              value={formData.price}
              onChange={(e) => onChange('price', e.target.value)}
              className="rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="weeks">Duration (weeks)</Label>
            <Input
              id="weeks"
              type="number"
              min="1"
              value={formData.weeks}
              onChange={(e) => onChange('weeks', parseInt(e.target.value))}
              className="rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="studentLimit">Student Limit</Label>
            <Input
              id="studentLimit"
              type="number"
              min="1"
              value={formData.studentLimit}
              onChange={(e) => onChange('studentLimit', parseInt(e.target.value))}
              className="rounded-xl"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="certificate"
            checked={formData.certificate}
            onCheckedChange={(checked) => onChange('certificate', checked)}
          />
          <Label htmlFor="certificate">Offer completion certificate</Label>
        </div>

        <div className="space-y-2">
          <Label htmlFor="overview">Course Overview</Label>
          <Textarea
            id="overview"
            placeholder="Detailed overview of what students will learn..."
            value={formData.overview}
            onChange={(e) => onChange('overview', e.target.value)}
            className="min-h-[120px] rounded-xl"
          />
        </div>
      </CardContent>
    </Card>
  );
};

export default CourseBasicInfoFormWithCategory;
