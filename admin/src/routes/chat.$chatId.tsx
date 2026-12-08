import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BackButton } from "@/components/ui/back-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorCard } from "@/components/ui/error-card";
import Heading from "@/components/ui/heading";
import { fetchChat, fetchChatMessages } from "@/lib/api/chats";
import { PERMISSION } from "@/lib/permissions";
import { Chat, Message } from "@/lib/types";
import { fallbackToFullImage, getProfileImageUrl } from "@/lib/utils";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader, User } from "lucide-react";
import { useEffect, useState } from "react";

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
        const errorMessage = err instanceof Error ? err.message : "Failed to load chat";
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
          <Loader className="w-5 h-5 animate-spin text-accent-ink" />
          <span className="text-ink-faint">Loading chat...</span>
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
        <p className="text-ink-soft mt-2">Chat ID: {chat._id}</p>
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
              <label className="text-sm font-medium text-ink-soft">Created At</label>
              <p className="text-ink">{new Date(chat.createdAt).toLocaleString()}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-ink-soft">Updated At</label>
              <p className="text-ink">{new Date(chat.updatedAt).toLocaleString()}</p>
            </div>
            {chat.lastMessageId && (
              <div>
                <label className="text-sm font-medium text-ink-soft">Last Message ID</label>
                <p className="text-ink font-mono text-sm">{chat.lastMessageId}</p>
              </div>
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-ink mb-2 block">
              Participants ({chat.participants.length})
            </label>
            <div className="space-y-2">
              {chat.participants.map((participant, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-lg bg-surface-muted p-3"
                >
                  <div className="flex-shrink-0">
                    {participant.profileImage ? (
                      <img
                        src={getProfileImageUrl(participant.profileImage, true)}
                        onError={fallbackToFullImage(participant.profileImage)}
                        alt={`${participant.userName || "User"}'s profile`}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center">
                        <User className="w-4 h-4 text-on-solid" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <button
                      onClick={() => navigate({ to: `/user/${participant.userId}` })}
                      className="text-sm text-accent-ink hover:text-accent-ink transition-colors font-medium"
                      title={participant.userId}
                    >
                      {participant.userName || participant.userId}
                    </button>
                    {participant.lastViewedAt && (
                      <p className="text-xs text-ink-soft">
                        Last viewed: {new Date(participant.lastViewedAt).toLocaleString()}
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
          <CardTitle>
            Messages ({messages.length}
            {hasMoreMessages ? "+" : ""})
          </CardTitle>
          <CardDescription>All messages in this chat</CardDescription>
        </CardHeader>
        <CardContent>
          {messages.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-ink-soft">No messages in this chat</p>
            </div>
          ) : (
            <div className="space-y-4">
              {hasMoreMessages && (
                <div className="text-center pb-4">
                  <button
                    onClick={loadMoreMessages}
                    disabled={loadingMore}
                    className="px-4 py-2 bg-accent hover:bg-accent-hover disabled:bg-accent-soft text-on-solid rounded-lg transition-colors flex items-center gap-2 mx-auto"
                  >
                    {loadingMore ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin" />
                        Loading...
                      </>
                    ) : (
                      "Load Previous Messages"
                    )}
                  </button>
                </div>
              )}
              {messages.map((message) => (
                <div key={message._id} className="rounded-lg bg-surface-muted p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      {message.senderProfileImage ? (
                        <img
                          src={getProfileImageUrl(message.senderProfileImage, true)}
                          onError={fallbackToFullImage(message.senderProfileImage)}
                          alt={`${message.senderName || "User"}'s profile`}
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-on-solid" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <button
                          onClick={() => navigate({ to: `/user/${message.senderId}` })}
                          className="text-sm text-accent-ink hover:text-accent-ink transition-colors font-medium"
                          title={message.senderId}
                        >
                          {message.senderName || message.senderId}
                        </button>
                        <p className="text-xs text-ink-soft">
                          {new Date(message.createdAt).toLocaleString()}
                        </p>
                        {message.replyTo && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-surface-muted text-ink-soft">
                            Reply
                          </span>
                        )}
                      </div>
                      <p className="text-ink whitespace-pre-wrap">{message.content}</p>
                      {message.replyTo && (
                        <p className="text-xs text-ink-soft mt-1">Reply to: {message.replyTo}</p>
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
    <ProtectedRoute permission={PERMISSION.chatsRead}>
      <div className="min-h-screen bg-canvas text-ink p-6">
        <ChatDetailContent chatId={chatId} />
      </div>
    </ProtectedRoute>
  );
}
