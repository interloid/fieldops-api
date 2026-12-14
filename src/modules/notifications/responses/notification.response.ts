export class NotificationResponse {
  id: string;
  userId?: string | null;
  targetRoles?: string[];
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}
