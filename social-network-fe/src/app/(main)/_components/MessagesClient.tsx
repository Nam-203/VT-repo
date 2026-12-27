'use client';

import * as React from 'react';
import Link from 'next/link';
import { MessageSquarePlus, Paperclip, Send, Smile, X } from 'lucide-react';
import { Button, Card, EmptyState, Modal, Skeleton } from '@/components/ui';
import { useMessaging } from '@/hooks/useMessaging';
import { cn } from '@/lib/cn';
import { ConversationSidebar } from './messages/ConversationSidebar';
import { ChatHeader } from './messages/ChatHeader';
import { MessageBubbleList } from './messages/MessageBubbleList';
import { MessageModals } from './messages/MessageModals';

const QUICK_EMOJIS = [
  '😀', '😂', '🥰', '😍', '😎', '🤔', '😢', '😭',
  '😡', '👍', '👎', '❤️', '🔥', '🎉', '👏', '🙏',
  '💯', '✨', '🚀', '👋', '😅', '🥺', '🤝', '💪',
  '🥳', '😴', '🤯', '🫶', '🇻🇳', '☕', '🍜', '🎵',
] as const;

export function MessagesClient() {
  const m = useMessaging();
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);

  return (
    <div className="space-y-4">
      {m.authLoading ? (
        <Card className="space-y-4 rounded-2xl p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </Card>
      ) : !m.isAuthenticated ? (
        <Card className="rounded-2xl p-8">
          <EmptyState
            icon={<MessageSquarePlus className="h-10 w-10 text-[var(--accent-primary)]" />}
            title="Nhắn tin & gọi thoại trực tiếp"
            description="Đăng nhập để trò chuyện 1:1, tạo nhóm chat tới 50 người và gọi thoại/video rõ nét."
            action={
              <Link href="/login">
                <Button className="rounded-full">Đăng nhập</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="grid h-[calc(100dvh-148px)] min-h-[540px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] md:grid-cols-[320px_minmax(0,1fr)]">
          <ConversationSidebar
            className={m.activeConv ? 'hidden md:flex' : 'flex'}
            connectionStatus={m.connectionStatus}
            conversations={m.filteredConversations}
            onlineUsers={m.onlineUsers}
            selectedId={m.selectedId}
            search={m.search}
            onSearchChange={m.setSearch}
            showArchived={m.showArchived}
            onToggleArchived={() => m.setShowArchived((v) => !v)}
            onSelect={m.selectConversation}
            onOpenHistory={() => m.setHistoryOpen(true)}
            onOpenNew={() => m.setNewModalOpen(true)}
          />

          <section className={cn('min-h-0 flex-col', m.activeConv ? 'flex' : 'hidden md:flex')}>
            {m.activeConv ? (
              <>
                <ChatHeader
                  conversation={m.activeConv}
                  isPeerOnline={m.activePeerOnline}
                  peerLastSeenAt={m.activePeerLastSeenAt}
                  isTyping={m.typingUsers.length > 0}
                  msgSearch={m.msgSearch}
                  onMsgSearchChange={m.setMsgSearch}
                  menuOpen={m.convMenuOpen}
                  onToggleMenu={() => m.setConvMenuOpen((v) => !v)}
                  onCall={m.triggerCall}
                  onUpdatePref={m.handleConvPref}
                  onBack={() => m.selectConversation('')}
                  onRequestDelete={() => {
                    m.setConvMenuOpen(false);
                    setConfirmDeleteOpen(true);
                  }}
                />

                <MessageBubbleList
                  messages={m.visibleMessages}
                  currentUserId={m.currentUserId}
                  isSearching={Boolean(m.msgSearch.trim())}
                  isTyping={m.typingUsers.length > 0}
                  reactionTargetId={m.reactionTargetId}
                  onToggleReactionTarget={m.setReactionTargetId}
                  onReply={m.setReplyTo}
                  onEdit={(msg) => {
                    m.setEditingMsg(msg);
                    m.setDraft(msg.content);
                  }}
                  onReaction={m.handleReaction}
                  onRecall={(id) => m.handleDeleteMessage(id, 'recall')}
                />

                {(m.replyTo || m.editingMsg) && (
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-4 py-2 text-xs">
                    <span className="truncate text-[var(--text-secondary)]">
                      {m.editingMsg
                        ? `Đang sửa: "${m.editingMsg.content}"`
                        : `Đang trả lời: "${m.replyTo?.content}"`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        m.setReplyTo(null);
                        m.setEditingMsg(null);
                        m.setDraft('');
                      }}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    setEmojiOpen(false);
                    void m.handleSend(e);
                  }}
                  className="relative flex items-center gap-2 border-t border-[var(--border-subtle)] p-3"
                >
                  {emojiOpen && (
                    <div className="absolute bottom-16 left-3 z-30 grid w-72 grid-cols-8 gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-md)]">
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => m.emitTyping(`${m.draft}${emoji}`)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label="Chọn biểu tượng cảm xúc"
                    title="Chọn emoji"
                    onClick={() => setEmojiOpen((v) => !v)}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                  >
                    <Smile className="h-4 w-4" />
                  </button>
                  <label
                    aria-label="Đính kèm ảnh hoặc video"
                    title="Đính kèm ảnh / video"
                    className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                  >
                    <Paperclip className="h-4 w-4" />
                    <input
                      type="file"
                      accept="image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                      hidden
                      disabled={m.sending}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void m.handleSendMedia(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <input
                    id="chat-message-input"
                    name="message"
                    value={m.draft}
                    onChange={(e) => m.emitTyping(e.target.value)}
                    placeholder={m.editingMsg ? 'Nhập nội dung mới...' : 'Nhập tin nhắn...'}
                    className="h-10 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 text-sm focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    variant="primary"
                    loading={m.sending}
                    aria-label="Gửi"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
                  <MessageSquarePlus className="h-6 w-6" />
                </span>
                <h2 className="text-base font-bold">Chọn một cuộc trò chuyện</h2>
                <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                  Nhắn tin tức thì và gọi thoại/video rõ nét cùng bạn bè trên Vòng Tròn.
                </p>
                <Button size="sm" className="mt-4 rounded-full" onClick={() => m.setNewModalOpen(true)}>
                  Tạo cuộc trò chuyện
                </Button>
              </div>
            )}
          </section>
        </div>
      )}

      <MessageModals
        newModalOpen={m.newModalOpen}
        onCloseNew={() => {
          m.setNewModalOpen(false);
          m.newConvForm.reset();
        }}
        newConvForm={m.newConvForm}
        onCreateConversation={(values) => m.createConversation.mutate(values)}
        creating={m.createConversation.isPending}
        historyOpen={m.historyOpen}
        onCloseHistory={() => m.setHistoryOpen(false)}
        callHistory={m.callHistory}
      />

      <Modal
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title={m.activeConv?.type === 'GROUP' ? 'Rời nhóm trò chuyện?' : 'Xóa cuộc trò chuyện?'}
        description={
          m.activeConv?.type === 'GROUP'
            ? 'Bạn sẽ rời khỏi nhóm này và không còn nhận tin nhắn mới từ nhóm.'
            : 'Toàn bộ lịch sử hiện tại sẽ được ẩn khỏi phía bạn. Đối phương vẫn giữ lịch sử trò chuyện.'
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => setConfirmDeleteOpen(false)}
          >
            Hủy
          </Button>
          <Button
            variant="danger"
            size="sm"
            className="rounded-full"
            loading={m.deleteConversation.isPending}
            onClick={() => {
              if (!m.activeConv) return;
              m.deleteConversation.mutate(m.activeConv.id, {
                onSuccess: () => setConfirmDeleteOpen(false),
              });
            }}
          >
            {m.activeConv?.type === 'GROUP' ? 'Rời nhóm' : 'Xóa cuộc trò chuyện'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
