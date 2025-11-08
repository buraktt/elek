import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { fetchChat, fetchChatMessages } from "@/lib/api/chats";
import { Chat, Message } from "@/lib/types";
import { getProfileImageUrl } from "@/lib/utils";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, User } from "lucide-react";
import { useEffect, useState } from "react";

// Color palette for participant backgrounds
const PARTICIPANT_COLORS = [
  "bg-blue-50 dark:bg-blue-950/30",
  "bg-green-50 dark:bg-green-950/30",
  "bg-purple-50 dark:bg-purple-950/30",
  "bg-orange-50 dark:bg-orange-950/30",
  "bg-pink-50 dark:bg-pink-950/30",
  "bg-indigo-50 dark:bg-indigo-950/30",
  "bg-teal-50 dark:bg-teal-950/30",
  "bg-yellow-50 dark:bg-yellow-950/30",
];

// Function to get consistent color for a participant
function getParticipantColor(senderId: string): string {
  // Use a simple hash of the senderId to get consistent colors
  let hash = 0;
  for (let i = 0; i < senderId.length; i++) {
    hash = ((hash << 5) - hash) + senderId.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  return PARTICIPANT_COLORS[Math.abs(hash) % PARTICIPANT_COLORS.length];
}

export const Route = createFileRoute("/chat/$chatId")({
  component: ChatDetailPage,
});

function ChatDetailContent({ chatId }: { chatId: string }) {
  const [chat, setChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  // Fetch chat and initial messages on mount
  useEffect(() => {
    const fetchChatData = async () => {
      setLoading(true);
      setError(null);
      try {
        const chatData = await fetchChat(chatId, 20, 0);
        setChat(chatData);
        setMessages(chatData.messages);
        setHasMoreMessages(chatData.messages.length === 20);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load chat";
        setError(errorMessage);
        console.error("Error fetching chat:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchChatData();
  }, [chatId]);

  // Load more messages
  const loadMoreMessages = async () => {
    if (loadingMore || !hasMoreMessages) return;

    setLoadingMore(true);
    


    try {
      const moreMessages = await fetchChatMessages(chatId, 20, messages.length);
      
      if (moreMessages.length === 0) {
        setHasMoreMessages(false);
      } else {
        setMessages((prev) => [...moreMessages, ...prev]);
        setHasMoreMessages(moreMessages.length === 20);
      }
    } catch (err) {
      setError("Failed to load more messages");
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-3">
          <Loader className="w-5 h-5 animate-spin text-cyan-600" />
          <span className="text-gray-400">Loading chat...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorCard error={error} />;
  }

  if (!chat) {
    return <ErrorCard error="Chat not found" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <BackButton to="/chats" label="Back to Chats" />
      </div>

      {/* Title */}
      <div>
  <Heading>Chat Details</Heading>
        <p className="text-gray-400 mt-2">Chat ID: {chat._id}</p>
      </div>

      {/* Chat Info */}
      <Card>
        <CardHeader>
          <CardTitle>Chat Information</CardTitle>
          <CardDescription>Basic details about this chat</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Created At
              </label>
              <p className="text-gray-900 dark:text-gray-100">
                {new Date(chat.createdAt).toLocaleString()}
              </p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Updated At
              </label>
              <p className="text-gray-900 dark:text-gray-100">
                {new Date(chat.updatedAt).toLocaleString()}
              </p>
            </div>
            {chat.lastMessageId && (
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Last Message ID
                </label>
                <p className="text-gray-900 dark:text-gray-100 font-mono text-sm">
                  {chat.lastMessageId}
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
              Participants ({chat.participants.length})
            </label>
            <div className="space-y-2">
              {chat.participants.map((participant, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-3 p-3 rounded-lg ${getParticipantColor(
                    participant.userId
                  )}`}
                >
                  <div className="flex-shrink-0">
                    {participant.profileImage ? (
                      <img
                        src={getProfileImageUrl(participant.profileImage, true)}
                        alt={`${participant.userName || 'User'}'s profile`}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center">
                        <User className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <button
                      onClick={() =>
                        navigate({ to: `/user/${participant.userId}` })
                      }
                      className="text-sm text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 transition-colors font-medium"
                      title={participant.userId}
                    >
                      {participant.userName || participant.userId}
                    </button>
                    {participant.lastViewedAt && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Last viewed:{" "}
                        {new Date(participant.lastViewedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Messages */}
      <Card>
        <CardHeader>
          <CardTitle>Messages ({messages.length}{hasMoreMessages ? '+' : ''})</CardTitle>
          <CardDescription>All messages in this chat</CardDescription>
        </CardHeader>
        <CardContent>
          {messages.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-gray-400">No messages in this chat</p>
            </div>
          ) : (
            <div className="space-y-4">
              {hasMoreMessages && (
                <div className="text-center pb-4">
                  <button
                    onClick={loadMoreMessages}
                    disabled={loadingMore}
                    className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-cyan-400 text-white rounded-md transition-colors flex items-center gap-2 mx-auto"
                  >
                    {loadingMore ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin" />
                        Loading...
                      </>
                    ) : (
                      'Load Previous Messages'
                    )}
                  </button>
                </div>
              )}
              {messages.map((message) => (
                <div
                  key={message._id}
                  className={`p-4 rounded-lg ${getParticipantColor(message.senderId)}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      {message.senderProfileImage ? (
                        <img
                          src={getProfileImageUrl(message.senderProfileImage, true)}
                          alt={`${message.senderName || 'User'}'s profile`}
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 bg-cyan-600 rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <button
                          onClick={() => navigate({ to: `/user/${message.senderId}` })}
                          className="text-sm text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 transition-colors font-medium"
                          title={message.senderId}
                        >
                          {message.senderName || message.senderId}
                        </button>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(message.createdAt).toLocaleString()}
                        </p>
                        {message.replyTo && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                            Reply
                          </span>
                        )}
                      </div>
                      <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                        {message.content}
                      </p>
                      {message.replyTo && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Reply to: {message.replyTo}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

        </CardContent>
      </Card>
    </div>
  );
}

function ChatDetailPage() {
  const { chatId } = Route.useParams();

  return (
    <ProtectedRoute>
  <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50 p-6">
        <ChatDetailContent chatId={chatId} />
      </div>
    </ProtectedRoute>
  );
}