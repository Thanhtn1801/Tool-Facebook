export interface FacebookPage {
  id: string; // Facebook Page ID
  name: string; // Name defined by user
  accessToken: string; // Page Access Token
  addedAt: string;
}

export interface ScheduledPost {
  id: string;
  pageId: string;
  pageName: string;
  caption: string;
  mediaType: 'none' | 'image' | 'video';
  mediaUrl?: string; // External URL
  mediaLocalPath?: string; // Uploaded local server path
  scheduledTime: string; // ISO String
  commentText: string;
  commentLink: string;
  status: 'scheduled' | 'posting' | 'completed' | 'failed';
  facebookPostId?: string;
  facebookCommentId?: string;
  error?: string;
  createdAt: string;
  executedAt?: string;
}

export interface ExecutionLog {
  id: string;
  postId: string;
  pageName: string;
  scheduledTime: string;
  executedAt: string;
  status: 'success' | 'failed';
  action: string;
  details: string;
  error?: string;
}
