
export interface Step {
  id: number;
  title: string;
  status: 'completed' | 'current' | 'locked';
  type: 'lesson' | 'quiz' | 'assignment';
}

export interface Week {
  id: number;
  title: string;
  status: 'completed' | 'current' | 'locked';
  steps: Step[];
}

export interface Roadmap {
  totalWeeks: number;
  weeks: Week[];
}

export interface Course {
  id: number;
  title: string;
  progress: number;
  totalSteps?: number;
  completedSteps?: number;
  nextLesson: string;
  estimatedCompletion?: string;
  roadmap?: Roadmap;
  duration?: string; // Add duration property for manual duration setting
}
