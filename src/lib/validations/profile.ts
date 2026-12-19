import { z } from 'zod'

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^https?:\/\/\S+$/i.test(value),
    'Enter a valid URL starting with https://',
  )

export const profileSchema = z.object({
  name: z.string().trim().max(255, 'Name is too long'),
  headline: z.string().trim().max(120, 'Headline is too long'),
  bio: z.string().trim().max(2000, 'Bio is too long'),
  skills: z.string().trim().max(500, 'Skills are too long'),
  github: optionalUrl,
  website: optionalUrl,
  x: optionalUrl,
  linkedin: optionalUrl,
  location: z.string().trim().max(120, 'Location is too long'),
  timezone: z.string().trim().max(64, 'Timezone is too long'),
  responseTime: z.string().trim().max(60),
  openToCollaborate: z.boolean(),
})

export type ProfileValues = z.infer<typeof profileSchema>

export const RESPONSE_TIME_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: 'Within 1 hour', label: 'Within 1 hour' },
  { value: 'Same day', label: 'Same day' },
  { value: 'Within 24 hours', label: 'Within 24 hours' },
  { value: '2–3 days', label: '2–3 days' },
  { value: '1 week+', label: '1 week or more' },
] as const
