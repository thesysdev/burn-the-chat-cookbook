export type Question = {
  question: string;
  topic: string;
  query: string;
  examples: string[];
};

export type Analysis = {
  title: string;
  questions: Question[];
  coverage: string;
};

export type Source = { title: string; url?: string; platform: string };
export type FollowUp = { program: string; sources: Source[] };
