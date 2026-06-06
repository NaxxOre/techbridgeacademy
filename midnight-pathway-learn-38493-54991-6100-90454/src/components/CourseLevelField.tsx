
import { Input } from '@/components/ui/input';

interface CourseLevelFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const CourseLevelField = ({ value, onChange, placeholder = "Enter course level (e.g., Beginner, Intermediate, Advanced)" }: CourseLevelFieldProps) => {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Course Level
      </label>
      <Input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="rounded-xl"
      />
      <p className="text-xs text-gray-500 mt-1">
        Specify the difficulty level or target audience for this course
      </p>
    </div>
  );
};

export default CourseLevelField;
