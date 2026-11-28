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
