
import React from 'react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

interface AssignmentButtonProps {
  courseId: string;
  moduleId: string;
  assignmentId: string;
  assignmentTitle: string;
}

const AssignmentButton = ({ courseId, moduleId, assignmentId, assignmentTitle }: AssignmentButtonProps) => {
  const navigate = useNavigate();

  const handleViewAssignment = () => {
    console.log('Navigating to assignment:', { courseId, moduleId, assignmentId });
    navigate(`/course/${courseId}/assignment/${assignmentId}`, { 
      state: { 
        moduleId, 
        assignmentTitle,
        assignmentId 
      } 
    });
  };

  return (
    <Button 
      onClick={handleViewAssignment}
      className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
    >
      View Assignment
    </Button>
  );
};

export default AssignmentButton;
