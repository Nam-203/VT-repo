import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Vui lòng nhập email hoặc số điện thoại'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

export const twoFactorSchema = z.object({
  twoFactorCode: z.string().trim().min(4, 'Vui lòng nhập mã xác thực 2FA / PIN'),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Tên hiển thị tối thiểu 2 ký tự'),
    email: z.string().trim().email('Email không hợp lệ'),
    password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự'),
    comfirmPassword: z.string().min(8, 'Vui lòng nhập lại mật khẩu'),
  })
  .refine((data) => data.password === data.comfirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['comfirmPassword'],
  });

export const verifyEmailSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
  otp: z.string().trim().min(4, 'Vui lòng nhập mã OTP hợp lệ'),
});

export const forgotPasswordEmailSchema = z.object({
  email: z.string().trim().email('Email không hợp lệ'),
});

export const forgotPasswordOtpSchema = z.object({
  otp: z.string().trim().min(4, 'Vui lòng nhập mã OTP'),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Mật khẩu mới tối thiểu 8 ký tự'),
    comfirmPassword: z.string().min(8, 'Vui lòng nhập lại mật khẩu mới'),
  })
  .refine((data) => data.password === data.comfirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['comfirmPassword'],
  });

export const onboardingSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, 'Tên người dùng 3–30 ký tự, chỉ gồm chữ thường, số và dấu gạch dưới'),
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
  interests: z.array(z.string()),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(6, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z.string().min(8, 'Mật khẩu mới tối thiểu 8 ký tự'),
    comfirmPassword: z.string().min(8, 'Vui lòng nhập lại mật khẩu mới'),
  })
  .refine((data) => data.newPassword === data.comfirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['comfirmPassword'],
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type TwoFactorValues = z.infer<typeof twoFactorSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type VerifyEmailValues = z.infer<typeof verifyEmailSchema>;
export type ForgotPasswordEmailValues = z.infer<typeof forgotPasswordEmailSchema>;
export type ForgotPasswordOtpValues = z.infer<typeof forgotPasswordOtpSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type OnboardingValues = z.infer<typeof onboardingSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
