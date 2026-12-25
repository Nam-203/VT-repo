import { z } from 'zod';

export const profileSettingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Tên hiển thị tối thiểu 2 ký tự')
    .max(50, 'Tối đa 50 ký tự'),
  bio: z
    .string()
    .trim()
    .max(160, 'Tiểu sử tối đa 160 ký tự')
    .optional()
    .or(z.literal('')),
  website: z
    .string()
    .trim()
    .url('URL không hợp lệ (cần https://...)')
    .optional()
    .or(z.literal('')),
  location: z
    .string()
    .trim()
    .max(80, 'Địa điểm tối đa 80 ký tự')
    .optional()
    .or(z.literal('')),
});

export const privacySettingsSchema = z.object({
  isPrivate: z.boolean(),
  dmPrivacy: z.enum(['EVERYONE', 'FOLLOWING', 'NONE']),
});

export const createCommunitySchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Tên cộng đồng tối thiểu 3 ký tự')
    .max(60, 'Tối đa 60 ký tự'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,40}$/, 'Slug chỉ gồm chữ thường, số và dấu gạch ngang (3–40 ký tự)'),
  description: z
    .string()
    .trim()
    .max(300, 'Mô tả tối đa 300 ký tự')
    .optional()
    .or(z.literal('')),
  isPrivate: z.boolean(),
});

const intField = (min: number, max: number) =>
  z
    .number({ invalid_type_error: 'Vui lòng nhập số hợp lệ' })
    .int('Vui lòng nhập số nguyên')
    .min(min, `Giá trị tối thiểu là ${min}`)
    .max(max, `Giá trị tối đa là ${max}`);

export const adminSystemSettingsSchema = z
  .object({
    postMaxLength: intField(50, 5000),
    postMaxImages: intField(1, 10),
    reelMinDuration: intField(1, 60),
    reelMaxDuration: intField(10, 600),
    reelMaxSizeMb: intField(10, 1024),
    chatMaxGroup: intField(2, 500),
    callMaxGroup: intField(2, 50),
    aiProvider: z.enum(['gemini', 'openai', 'self_hosted']),
  })
  .refine((d) => d.reelMaxDuration > d.reelMinDuration, {
    message: 'Thời lượng tối đa phải lớn hơn tối thiểu',
    path: ['reelMaxDuration'],
  });

export const reportSchema = z.object({
  reasonCode: z.enum(['SPAM', 'HARASSMENT', 'HATE_SPEECH', 'IMPERSONATION', 'SCAM', 'OTHER']),
  description: z
    .string()
    .trim()
    .max(500, 'Mô tả tối đa 500 ký tự')
    .optional()
    .or(z.literal('')),
});

export const createConversationSchema = z.object({
  participantUsernames: z
    .string()
    .trim()
    .min(2, 'Nhập ít nhất 1 @username người nhận'),
  title: z
    .string()
    .trim()
    .max(80, 'Tên nhóm tối đa 80 ký tự')
    .optional()
    .or(z.literal('')),
});

export type ProfileSettingsValues = z.infer<typeof profileSettingsSchema>;
export type PrivacySettingsValues = z.infer<typeof privacySettingsSchema>;
export type CreateCommunityValues = z.infer<typeof createCommunitySchema>;
export type AdminSystemSettingsValues = z.infer<typeof adminSystemSettingsSchema>;
export type ReportValues = z.infer<typeof reportSchema>;
export type CreateConversationValues = z.infer<typeof createConversationSchema>;
