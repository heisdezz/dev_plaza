import { useEffect, useMemo } from 'react'
import { useMutation } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ExternalLinkIcon, Loader2Icon } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { LocationInput } from '@/components/ui/location-input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'
import {
  RESPONSE_TIME_OPTIONS,
  profileSchema,
  type ProfileValues,
} from '@/lib/validations/profile'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_app/dashboard/profile')({
  component: ProfilePage,
})

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function getTimezones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return ['Africa/Lagos', 'Europe/London', 'America/New_York', 'UTC']
  }
}

function ProfilePage() {
  const record = useAuthStore((state) => state.record)

  const defaults = useMemo<ProfileValues>(() => {
    const links = asRecord(record?.links)
    return {
      name: asString(record?.name),
      headline: asString(record?.headline),
      bio: asString(record?.bio),
      skills: asStringArray(record?.skills).join(', '),
      github: asString(links.github),
      website: asString(links.website),
      x: asString(links.x),
      linkedin: asString(links.linkedin),
      location: asString(record?.location),
      timezone: asString(record?.timezone),
      responseTime: asString(record?.responseTime),
      openToCollaborate: Boolean(record?.openToCollaborate),
    }
  }, [record])

  const timezones = useMemo(getTimezones, [])

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  })

  useEffect(() => {
    reset(defaults)
  }, [defaults, reset])

  const saveProfile = useMutation({
    mutationFn: async (values: ProfileValues) => {
      if (!record) throw new Error('You are not signed in.')
      const skills = values.skills
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean)
      return getPocketBaseClient()
        .collection('users')
        .update(record.id, {
          name: values.name,
          headline: values.headline,
          bio: values.bio,
          skills,
          links: {
            github: values.github,
            website: values.website,
            x: values.x,
            linkedin: values.linkedin,
          },
          location: values.location,
          timezone: values.timezone,
          responseTime: values.responseTime,
          openToCollaborate: values.openToCollaborate,
        })
    },
    onSuccess: async () => {
      await getPocketBaseClient().collection('users').authRefresh()
      toast.success('Profile saved.')
    },
    onError: (error) => toast.error(getPocketBaseErrorMessage(error)),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Developer profile
          </h1>
          <p className="text-sm text-muted-foreground">
            These details appear on your public seller profile and listings.
          </p>
        </div>
        {record && (
          <Button
            variant="outline"
            size="sm"
            render={<Link to="/developers/$id" params={{ id: record.id }} />}
          >
            <ExternalLinkIcon />
            View public profile
          </Button>
        )}
      </div>

      <form onSubmit={handleSubmit((values) => saveProfile.mutate(values))}>
        <FieldGroup>
          <Card>
            <CardHeader>
              <CardTitle>Basics</CardTitle>
              <CardDescription>Who you are as a developer.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field data-invalid={Boolean(errors.name)}>
                  <FieldLabel htmlFor="name">Display name</FieldLabel>
                  <Input
                    id="name"
                    autoComplete="name"
                    aria-invalid={Boolean(errors.name)}
                    {...register('name')}
                  />
                  <FieldError errors={[errors.name]} />
                </Field>
                <Field data-invalid={Boolean(errors.headline)}>
                  <FieldLabel htmlFor="headline">Headline</FieldLabel>
                  <Input
                    id="headline"
                    placeholder="Full-stack developer · React & Go"
                    aria-invalid={Boolean(errors.headline)}
                    {...register('headline')}
                  />
                  <FieldError errors={[errors.headline]} />
                </Field>
                <Field data-invalid={Boolean(errors.bio)}>
                  <FieldLabel htmlFor="bio">Bio</FieldLabel>
                  <Textarea
                    id="bio"
                    rows={5}
                    placeholder="What you build, your experience, and what you are looking for."
                    aria-invalid={Boolean(errors.bio)}
                    {...register('bio')}
                  />
                  <FieldDescription>
                    {defaults.bio.length > 0
                      ? `${defaults.bio.length} characters previously saved`
                      : 'Up to 2000 characters.'}
                  </FieldDescription>
                  <FieldError errors={[errors.bio]} />
                </Field>
                <Field data-invalid={Boolean(errors.skills)}>
                  <FieldLabel htmlFor="skills">Skills</FieldLabel>
                  <Input
                    id="skills"
                    placeholder="React, TypeScript, Go, PostgreSQL"
                    aria-invalid={Boolean(errors.skills)}
                    {...register('skills')}
                  />
                  <FieldDescription>
                    Comma-separated. Stored as a list.
                  </FieldDescription>
                  <FieldError errors={[errors.skills]} />
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Links</CardTitle>
              <CardDescription>
                Where buyers and collaborators can find your work.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                {(
                  [
                    ['github', 'GitHub', 'https://github.com/you'],
                    ['website', 'Website', 'https://your-site.dev'],
                    ['x', 'X / Twitter', 'https://x.com/you'],
                    ['linkedin', 'LinkedIn', 'https://linkedin.com/in/you'],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <Field key={key} data-invalid={Boolean(errors[key])}>
                    <FieldLabel htmlFor={key}>{label}</FieldLabel>
                    <Input
                      id={key}
                      type="url"
                      placeholder={placeholder}
                      aria-invalid={Boolean(errors[key])}
                      {...register(key)}
                    />
                    <FieldError errors={[errors[key]]} />
                  </Field>
                ))}
              </FieldGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Availability</CardTitle>
              <CardDescription>
                Helps buyers know when they can reach you.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field data-invalid={Boolean(errors.location)}>
                  <FieldLabel htmlFor="location">Location</FieldLabel>
                  <Controller
                    control={control}
                    name="location"
                    render={({ field }) => (
                      <LocationInput
                        id="location"
                        value={field.value}
                        onChange={field.onChange}
                        aria-invalid={Boolean(errors.location)}
                      />
                    )}
                  />
                  <FieldError errors={[errors.location]} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="timezone">Timezone</FieldLabel>
                  <Input
                    id="timezone"
                    list="timezones"
                    placeholder="Africa/Lagos"
                    {...register('timezone')}
                  />
                  <datalist id="timezones">
                    {timezones.map((timezone) => (
                      <option key={timezone} value={timezone} />
                    ))}
                  </datalist>
                  <FieldError errors={[errors.timezone]} />
                </Field>
                <Field>
                  <FieldLabel>Typical response time</FieldLabel>
                  <Controller
                    control={control}
                    name="responseTime"
                    render={({ field }) => (
                      <Select
                        value={field.value || null}
                        onValueChange={(value) =>
                          field.onChange(value ?? '')
                        }
                      >
                        <SelectTrigger className="w-56">
                          <SelectValue placeholder="Not specified" />
                        </SelectTrigger>
                        <SelectContent>
                          {RESPONSE_TIME_OPTIONS.map((option) => (
                            <SelectItem
                              key={option.value || 'none'}
                              value={option.value || 'none'}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError errors={[errors.responseTime]} />
                </Field>
                <Field orientation="horizontal">
                  <Controller
                    control={control}
                    name="openToCollaborate"
                    render={({ field }) => (
                      <Switch
                        id="openToCollaborate"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  <div className="space-y-1">
                    <FieldLabel htmlFor="openToCollaborate">
                      Open to collaborate
                    </FieldLabel>
                    <FieldDescription>
                      Show that other developers can reach out for
                      collaboration or work.
                    </FieldDescription>
                  </div>
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>

          <Button type="submit" disabled={saveProfile.isPending}>
            {saveProfile.isPending && (
              <Loader2Icon className="animate-spin" />
            )}
            Save profile
          </Button>
        </FieldGroup>
      </form>
    </div>
  )
}
