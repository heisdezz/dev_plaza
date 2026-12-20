import { isValidPhoneNumber } from 'react-phone-number-input'
import { z } from 'zod'

export const emailField = z.email('Enter a valid email address')

export const phoneField = z
  .string()
  .trim()
  .min(1, 'Phone number is required')
  .refine(isValidPhoneNumber, 'Enter a valid phone number')

export const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required'),
})

export const registerSchema = z
  .object({
    email: emailField,
    phone: phoneField,
    password: passwordField,
    passwordConfirm: z.string(),
  })
  .refine((values) => values.password === values.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Passwords do not match',
  })

export const forgotPasswordSchema = z.object({
  email: emailField,
})

export const resetPasswordSchema = z
  .object({
    password: passwordField,
    passwordConfirm: z.string(),
  })
  .refine((values) => values.password === values.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Passwords do not match',
  })

export const phoneSchema = z.object({
  phone: phoneField,
})

export const otpSchema = z.object({
  code: z.string().length(6, 'Enter the 6-digit code'),
})

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
export type PhoneValues = z.infer<typeof phoneSchema>
export type OtpValues = z.infer<typeof otpSchema>
