export interface VideoMetadata {
  id: string;
  title: string;
  description?: string;
  url: string;
  thumbnailUrl?: string;
  duration?: number;
  views: number;
  authorId: string;
  authorName: string;
  createdAt: any; // Firestore Timestamp
  isPublic: boolean;
  fileSize: number;
  mimeType: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  createdAt: any;
}
