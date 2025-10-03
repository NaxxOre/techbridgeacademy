
export interface UploadedFile {
  id: number;
  title: string;
  type: 'video' | 'document' | 'image';
  filename: string;
  size: string;
  uploadDate: string;
  week: string;
  isLocked: boolean;
  views: number;
  downloads: number;
}

export interface UploadData {
  title: string;
  description: string;
  type: 'video' | 'document' | 'image';
  file: File | null;
  week: string;
  isLocked: boolean;
}
