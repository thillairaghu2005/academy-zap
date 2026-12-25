export interface Author {
  id: string;
  name: string;
  avatar_url?: string;
  role: "super_admin" | "admin" | "author" | "intern" | "student" | "mentor";
}

export interface Reply {
  id: string;
  thread_id: string;
  author: Author;
  content: string;
  upvotes: number;
  created_at: string;
  is_accepted_answer: boolean;
}

export interface Thread {
  id: string;
  lesson_id: string;
  author: Author;
  title: string;
  content: string;
  upvotes: number;
  created_at: string;
  tags: string[];
  replies: Reply[];
  is_resolved: boolean;
}
