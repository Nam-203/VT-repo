import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ChatMessageDocument = HydratedDocument<ChatMessage>;

@Schema({ _id: false })
export class MessageReactionDoc {
  @Prop({ required: true })
  emoji!: string;

  @Prop({ type: [String], default: [] })
  userIds!: string[];
}

@Schema({ _id: false })
export class ReplySnapshotDoc {
  @Prop({ required: true })
  id!: string;

  @Prop({ default: '' })
  content!: string;

  @Prop({ type: String, required: false })
  senderName?: string;
}

@Schema({ _id: false })
export class MessageAttachmentDoc {
  @Prop({ required: true })
  url!: string;

  @Prop({ type: String, enum: ['IMAGE', 'VIDEO', 'FILE'], default: 'IMAGE' })
  type!: 'IMAGE' | 'VIDEO' | 'FILE';

  @Prop({ type: String, required: false })
  mimeType?: string;
}

@Schema({ collection: 'messages', timestamps: true })
export class ChatMessage {
  @Prop({ required: true, index: true })
  conversationId!: string;

  @Prop({ required: true, index: true })
  senderId!: string;

  @Prop({ required: true })
  clientMessageId!: string;

  @Prop({ type: String, enum: ['TEXT', 'MEDIA', 'SYSTEM'], default: 'TEXT' })
  type!: 'TEXT' | 'MEDIA' | 'SYSTEM';

  @Prop({ default: '' })
  content!: string;

  @Prop({ type: [String], default: [] })
  attachmentMediaIds!: string[];

  @Prop({ type: [MessageAttachmentDoc], default: [] })
  attachments!: MessageAttachmentDoc[];

  @Prop({ type: String, default: null })
  replyToMessageId!: string | null;

  @Prop({ type: ReplySnapshotDoc, default: null })
  replyToSnapshot!: ReplySnapshotDoc | null;

  @Prop({ type: [MessageReactionDoc], default: [] })
  reactions!: MessageReactionDoc[];

  @Prop({ type: [String], default: [] })
  hiddenForUserIds!: string[];

  @Prop({ type: Date, default: null })
  editedAt!: Date | null;

  @Prop({ type: Date, default: null })
  recalledAt!: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);
ChatMessageSchema.index(
  { conversationId: 1, clientMessageId: 1 },
  { unique: true }
);
ChatMessageSchema.index({ conversationId: 1, _id: -1 });
