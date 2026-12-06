export interface Identity {
  _id: string;
  provider: string;
  identity: string;
  user: string;
  userName?: string;
  data?: any;
  createdAt: string;
  updatedAt: string;
}

export interface ChatParticipant {
  userId: string;
  userName?: string;
  profileImage?: string;
  lastViewedAt?: string;
}

export interface Chat {
  _id: string;
  participants: ChatParticipant[];
  createdAt: string;
  updatedAt: string;
  lastMessageId?: string;
}

export interface Message {
  _id: string;
  chatId: string;
  senderId: string;
  senderName?: string;
  senderProfileImage?: string;
  content: string;
  createdAt: string;
  replyTo?: string;
}

/**
 * The signed-in admin, as returned by `POST /api/login` and `GET /api/me` and
 * stored in localStorage. The session itself lives in an HTTP-only cookie.
 *
 * `permissions` is the effective set (role bundles plus extra grants) and is
 * what `useAuth().can()` checks; the API resolves it on every request, so a
 * role change applies without a new login.
 */
export interface AuthUser {
  _id: string;
  email: string;
  name: string;
  roles: string[];
  grants: string[];
  permissions: string[];
  isActive: boolean;
}
