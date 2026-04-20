export type Grade = 6 | 7 | 8 | 9;

export interface Theme {
  id: string;
  title: string;
  description: string;
  grade: Grade;
}

export interface Vocabulary {
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  imageUrl?: string;
}

export type QuizQuestionType = 'choice' | 'listening' | 'speaking';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface GameCard {
  id: string;
  text: string;
  type: 'word' | 'meaning';
  matchId: string;
}

export interface UserProgress {
  points: number;
  level: number;
  badges: string[];
  completedThemes: string[];
}
