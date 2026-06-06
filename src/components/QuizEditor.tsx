
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2, Save } from 'lucide-react';
import { Quiz, QuizQuestion } from '@/contexts/CourseContext';

interface QuizEditorProps {
  quiz: Quiz;
  onUpdate: (updatedQuiz: Quiz) => void;
  onDelete: () => void;
}

const QuizEditor = ({ quiz, onUpdate, onDelete }: QuizEditorProps) => {
  const { toast } = useToast();
  const [editingQuiz, setEditingQuiz] = useState<Quiz>({ ...quiz });

  const handleQuizChange = (field: keyof Quiz, value: any) => {
    setEditingQuiz(prev => ({ ...prev, [field]: value }));
  };

  const handleQuestionChange = (questionIndex: number, field: keyof QuizQuestion, value: any) => {
    const updatedQuestions = [...editingQuiz.questions];
    updatedQuestions[questionIndex] = { ...updatedQuestions[questionIndex], [field]: value };
    setEditingQuiz(prev => ({ ...prev, questions: updatedQuestions }));
  };

  const handleOptionChange = (questionIndex: number, optionIndex: number, value: string) => {
    const updatedQuestions = [...editingQuiz.questions];
    const updatedOptions = [...updatedQuestions[questionIndex].options];
    updatedOptions[optionIndex] = value;
    updatedQuestions[questionIndex] = { ...updatedQuestions[questionIndex], options: updatedOptions };
    setEditingQuiz(prev => ({ ...prev, questions: updatedQuestions }));
  };

  const addQuestion = () => {
    const newQuestion: QuizQuestion = {
      id: `question-${Date.now()}`,
      question: '',
      options: ['', '', '', ''],
      correctAnswer: 0
    };
    setEditingQuiz(prev => ({ ...prev, questions: [...prev.questions, newQuestion] }));
  };

  const removeQuestion = (questionIndex: number) => {
    const updatedQuestions = editingQuiz.questions.filter((_, index) => index !== questionIndex);
    setEditingQuiz(prev => ({ ...prev, questions: updatedQuestions }));
  };

  const saveQuiz = () => {
    // Validate quiz
    if (!editingQuiz.title.trim()) {
      toast({
        title: "Error",
        description: "Quiz title is required.",
        variant: "destructive"
      });
      return;
    }

    if (editingQuiz.questions.length === 0) {
      toast({
        title: "Error", 
        description: "At least one question is required.",
        variant: "destructive"
      });
      return;
    }

    for (let i = 0; i < editingQuiz.questions.length; i++) {
      const question = editingQuiz.questions[i];
      if (!question.question.trim()) {
        toast({
          title: "Error",
          description: `Question ${i + 1} text is required.`,
          variant: "destructive"
        });
        return;
      }
      
      if (question.options.some(opt => !opt.trim())) {
        toast({
          title: "Error", 
          description: `All options for question ${i + 1} must be filled.`,
          variant: "destructive"
        });
        return;
      }
    }

    onUpdate(editingQuiz);
    toast({
      title: "Success",
      description: "Quiz updated successfully!"
    });
  };

  return (
    <Card className="border-0 shadow-lg rounded-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Edit Quiz: {quiz.title}</CardTitle>
          <div className="space-x-2">
            <Button onClick={saveQuiz} className="bg-green-600 hover:bg-green-700 text-white rounded-lg">
              <Save className="w-4 h-4 mr-2" />
              Save Quiz
            </Button>
            <Button onClick={onDelete} variant="outline" className="border-red-200 text-red-700 hover:bg-red-50 rounded-lg">
              <Trash2 className="w-4 h-4 mr-2" />
              Delete Quiz
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <Label className="text-sm font-medium mb-2 block">Quiz Title *</Label>
            <Input
              value={editingQuiz.title}
              onChange={(e) => handleQuizChange('title', e.target.value)}
              placeholder="Enter quiz title"
              className="rounded-xl"
            />
          </div>
          <div>
            <Label className="text-sm font-medium mb-2 block">Passing Score (%) *</Label>
            <Input
              type="number"
              min="0"
              max="100"
              value={editingQuiz.passingScore}
              onChange={(e) => handleQuizChange('passingScore', parseInt(e.target.value) || 0)}
              placeholder="70"
              className="rounded-xl"
            />
          </div>
        </div>

        <div>
          <Label className="text-sm font-medium mb-2 block">Description</Label>
          <Textarea
            value={editingQuiz.description}
            onChange={(e) => handleQuizChange('description', e.target.value)}
            placeholder="Enter quiz description"
            rows={3}
            className="rounded-xl"
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-lg font-semibold">Questions ({editingQuiz.questions.length})</h4>
            <Button onClick={addQuestion} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
              <Plus className="w-4 h-4 mr-2" />
              Add Question
            </Button>
          </div>

          {editingQuiz.questions.map((question, questionIndex) => (
            <Card key={question.id} className="border border-gray-200">
              <CardContent className="p-4 space-y-4">
                <div className="flex items-start justify-between">
                  <Label className="text-sm font-medium">Question {questionIndex + 1}</Label>
                  <Button
                    onClick={() => removeQuestion(questionIndex)}
                    variant="outline"
                    size="sm"
                    className="border-red-200 text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                
                <Textarea
                  value={question.question}
                  onChange={(e) => handleQuestionChange(questionIndex, 'question', e.target.value)}
                  placeholder="Enter your question here..."
                  rows={2}
                  className="rounded-xl"
                />

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Answer Options</Label>
                  <RadioGroup
                    value={question.correctAnswer.toString()}
                    onValueChange={(value) => handleQuestionChange(questionIndex, 'correctAnswer', parseInt(value))}
                  >
                    {question.options.map((option, optionIndex) => (
                      <div key={optionIndex} className="flex items-center space-x-2">
                        <RadioGroupItem value={optionIndex.toString()} id={`q${questionIndex}-option${optionIndex}`} />
                        <Input
                          value={option}
                          onChange={(e) => handleOptionChange(questionIndex, optionIndex, e.target.value)}
                          placeholder={`Option ${optionIndex + 1}`}
                          className="flex-1 rounded-xl"
                        />
                        <Label 
                          htmlFor={`q${questionIndex}-option${optionIndex}`}
                          className="text-xs text-gray-500 cursor-pointer"
                        >
                          {question.correctAnswer === optionIndex ? '(Correct)' : '(Click to mark correct)'}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default QuizEditor;
