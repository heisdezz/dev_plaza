import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { AlertTriangleIcon, Loader2Icon } from 'lucide-react'
import type { RecordModel } from 'pocketbase'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { appConfig } from '@/config/app'
import { LISTING_CATEGORIES, asString, asStringArray, splitList, toNumber } from '@/lib/listings'
import {
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'
import { getPlanSpec, usePlansQuery, type PlanId } from '@/lib/trust'
import {
  LISTING_DEFAULTS,
  listingSchema,
  type ListingValues,
} from '@/lib/validations/listing'
import { useAuthStore } from '@/stores/auth-store'

interface ListingFormProps {
  mode: 'create' | 'edit'
  listing?: RecordModel
}

function defaultsFromListing(listing?: RecordModel): ListingValues {
  if (!listing) {
    return { ...LISTING_DEFAULTS, currency: appConfig.currency }
  }
  const numberToInput = (value: unknown) =>
    typeof value === 'number' ? String(value) : ''
  return {
    title: asString(listing.title),
    summary: asString(listing.summary),
    description: asString(listing.description),
    type: listing.type === 'app' ? 'app' : 'codebase',
    category: asString(listing.category) || 'other',
    tags: asStringArray(listing.tags).join(', '),
    stack: asStringArray(listing.stack).join(', '),
    contactForPrice: Boolean(listing.contactForPrice),
    price: numberToInput(listing.price),
    currency: asString(listing.currency) || appConfig.currency,
    saleModel:
      listing.saleModel === 'exclusive' || listing.saleModel === 'contact'
        ? listing.saleModel
        : 'multi-buyer-licence',
    demoUrl: asString(listing.demoUrl),
    repoUrl: asString(listing.repoUrl),
    setupNotes: asString(listing.setupNotes),
    ownershipDeclaration: Boolean(listing.ownershipDeclaration),
    licenceTerms: asString(listing.licenceTerms),
    includedAssets: asString(listing.includedAssets),
    handoverMethod: asString(listing.handoverMethod),
    supportTerms: asString(listing.supportTerms),
    refundPolicy: asString(listing.refundPolicy),
    monthlyRevenue: numberToInput(listing.monthlyRevenue),
    monthlyCosts: numberToInput(listing.monthlyCosts),
    monthlyTraffic: numberToInput(listing.monthlyTraffic),
    reasonForSelling: asString(listing.reasonForSelling),
    paymentLink: asString(listing.paymentLink),
    contactForPayment: Boolean(listing.contactForPayment),
    contactLink: asString(listing.contactLink),
  }
}

export function ListingForm({ mode, listing }: ListingFormProps) {
  const navigate = useNavigate()
  const record = useAuthStore((state) => state.record)
  const sellerId = record?.id
  const planId = (asString(record?.plan) || 'free') as PlanId
  const plansQuery = usePlansQuery()
  const planSpec = getPlanSpec(plansQuery.data?.plans, planId)
  const [images, setImages] = useState<File[]>([])

  // Track active/in-review slots against the seller's plan limit (excluding current listing on edit)
  const usageQuery = useQuery({
    queryKey: ['seller-slot-usage', sellerId, listing?.id ?? 'new'],
    enabled: Boolean(sellerId),
    queryFn: async () => {
      const items = await getPocketBaseClient().collection('listings').getFullList({
        filter: `seller = "${sellerId}" && (status = "active" || status = "in_review")${listing?.id ? ` && id != "${listing.id}"` : ''}`,
        fields: 'id,status',
      })
      return items.length
    },
  })

  const usedSlots = usageQuery.data ?? 0
  const atPlanLimit = usedSlots >= planSpec.activeLimit

  const defaults = useMemo(() => defaultsFromListing(listing), [listing])

  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ListingValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: defaults,
  })

  const contactForPrice = watch('contactForPrice')
  const type = watch('type')

  const saveListing = useMutation({
    mutationFn: async ({
      values,
      intent,
    }: {
      values: ListingValues
      intent: 'draft' | 'publish'
    }) => {
      if (!sellerId) throw new Error('You are not signed in.')
      if (intent === 'publish' && !values.ownershipDeclaration) {
        throw new Error('Confirm the ownership declaration before publishing.')
      }

      const status =
        intent === 'draft'
          ? 'draft'
          : values.saleModel === 'exclusive' || values.saleModel === 'contact'
            ? 'in_review'
            : 'active'

      const payload: Record<string, unknown> = {
        seller: sellerId,
        title: values.title,
        summary: values.summary,
        description: values.description,
        type: values.type,
        category: values.category,
        tags: splitList(values.tags),
        stack: splitList(values.stack),
        price: toNumber(values.price),
        currency: values.currency,
        contactForPrice: values.contactForPrice,
        saleModel: values.saleModel,
        demoUrl: values.demoUrl,
        repoUrl: values.repoUrl,
        setupNotes: values.setupNotes,
        ownershipDeclaration: values.ownershipDeclaration,
        licenceTerms: values.licenceTerms,
        includedAssets: values.includedAssets,
        handoverMethod: values.handoverMethod,
        supportTerms: values.supportTerms,
        refundPolicy: values.refundPolicy,
        monthlyRevenue: toNumber(values.monthlyRevenue),
        monthlyCosts: toNumber(values.monthlyCosts),
        monthlyTraffic: toNumber(values.monthlyTraffic),
        reasonForSelling: values.reasonForSelling,
        paymentLink: values.paymentLink,
        contactForPayment: values.contactForPayment,
        contactLink: values.contactLink,
        status,
      }

      const pb = getPocketBaseClient()

      if (images.length > 0) {
        const data = new FormData()
        for (const [key, value] of Object.entries(payload)) {
          if (Array.isArray(value)) {
            data.append(key, JSON.stringify(value))
          } else if (typeof value === 'boolean' || typeof value === 'number') {
            data.append(key, String(value))
          } else if (typeof value === 'string') {
            data.append(key, value)
          }
        }
        for (const image of images) {
          data.append('images', image)
        }
        return mode === 'create'
          ? pb.collection('listings').create(data)
          : pb.collection('listings').update(listing!.id, data)
      }

      return mode === 'create'
        ? pb.collection('listings').create(payload)
        : pb.collection('listings').update(listing!.id, payload)
    },
    onSuccess: (record) => {
      toast.success(
        record.status === 'active'
          ? 'Listing published.'
          : record.status === 'in_review'
            ? 'Listing submitted for review.'
            : 'Draft saved.',
      )
      void navigate({ to: '/dashboard' })
    },
    onError: (error) => toast.error(getPocketBaseErrorMessage(error)),
  })

  const submit =
    (intent: 'draft' | 'publish') =>
    (values: ListingValues) =>
      saveListing.mutate({ values, intent })

  return (
    <form
      onSubmit={handleSubmit(submit('draft'))}
      className="space-y-6"
      noValidate
    >
      {atPlanLimit && (
        <Alert>
          <AlertTriangleIcon />
          <AlertTitle>
            {planSpec.name} plan listing limit reached ({usedSlots}/{planSpec.activeLimit})
          </AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              Your {planSpec.name} plan allows up to {planSpec.activeLimit} active or in-review listings. Save this as a draft, pause an existing listing, or upgrade your plan to publish more.
            </span>
            <Button size="xs" variant="outline" render={<Link to="/dashboard/billing" />}>
              Upgrade plan
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <FieldGroup>
        <Card>
          <CardHeader>
            <CardTitle>Basics</CardTitle>
            <CardDescription>What you are selling.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.title)}>
                <FieldLabel htmlFor="title">Title</FieldLabel>
                <Input
                  id="title"
                  placeholder="SaaS starter kit with auth, billing and admin"
                  aria-invalid={Boolean(errors.title)}
                  {...register('title')}
                />
                <FieldError errors={[errors.title]} />
              </Field>
              <Field data-invalid={Boolean(errors.summary)}>
                <FieldLabel htmlFor="summary">Summary</FieldLabel>
                <Input
                  id="summary"
                  placeholder="One line shown on listing cards"
                  {...register('summary')}
                />
                <FieldError errors={[errors.summary]} />
              </Field>
              <Field data-invalid={Boolean(errors.description)}>
                <FieldLabel htmlFor="description">Description</FieldLabel>
                <Textarea
                  id="description"
                  rows={6}
                  placeholder="What is included, what it does, and who it is for."
                  {...register('description')}
                />
                <FieldError errors={[errors.description]} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel>Type</FieldLabel>
                  <Controller
                    control={control}
                    name="type"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(value) =>
                          field.onChange(value ?? 'codebase')
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="codebase">Codebase</SelectItem>
                          <SelectItem value="app">App</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
                <Field>
                  <FieldLabel>Category</FieldLabel>
                  <Controller
                    control={control}
                    name="category"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(value) => field.onChange(value ?? '')}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a category" />
                        </SelectTrigger>
                        <SelectContent>
                          {LISTING_CATEGORIES.map((category) => (
                            <SelectItem
                              key={category.value}
                              value={category.value}
                            >
                              {category.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="stack">Tech stack</FieldLabel>
                  <Input
                    id="stack"
                    placeholder="React, TypeScript, Go"
                    {...register('stack')}
                  />
                  <FieldDescription>Comma-separated.</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="tags">Tags</FieldLabel>
                  <Input
                    id="tags"
                    placeholder="auth, billing, dashboard"
                    {...register('tags')}
                  />
                  <FieldDescription>Comma-separated.</FieldDescription>
                </Field>
              </div>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pricing</CardTitle>
            <CardDescription>How the sale is structured.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field orientation="horizontal">
                <Controller
                  control={control}
                  name="contactForPrice"
                  render={({ field }) => (
                    <Switch
                      id="contactForPrice"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <div>
                  <FieldLabel htmlFor="contactForPrice">
                    Contact for price
                  </FieldLabel>
                  <FieldDescription>
                    Hide the price and let buyers ask.
                  </FieldDescription>
                </div>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={Boolean(errors.price)}>
                  <FieldLabel htmlFor="price">Price</FieldLabel>
                  <Input
                    id="price"
                    type="number"
                    min={0}
                    step="any"
                    disabled={contactForPrice}
                    aria-invalid={Boolean(errors.price)}
                    {...register('price')}
                  />
                  <FieldError errors={[errors.price]} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="currency">Currency</FieldLabel>
                  <Input id="currency" maxLength={8} {...register('currency')} />
                </Field>
              </div>
              <Field>
                <FieldLabel>Sale model</FieldLabel>
                <Controller
                  control={control}
                  name="saleModel"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) =>
                        field.onChange(value ?? 'multi-buyer-licence')
                      }
                    >
                      <SelectTrigger className="w-full sm:w-72">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="multi-buyer-licence">
                          Multi-buyer licence
                        </SelectItem>
                        <SelectItem value="exclusive">
                          Exclusive / full transfer
                        </SelectItem>
                        <SelectItem value="contact">Contact seller</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldDescription>
                  Exclusive sales require an ownership check and go to review.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Technical</CardTitle>
            <CardDescription>Links, media, and setup.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={Boolean(errors.demoUrl)}>
                  <FieldLabel htmlFor="demoUrl">Demo URL</FieldLabel>
                  <Input
                    id="demoUrl"
                    type="url"
                    placeholder="https://demo.example.com"
                    aria-invalid={Boolean(errors.demoUrl)}
                    {...register('demoUrl')}
                  />
                  <FieldError errors={[errors.demoUrl]} />
                </Field>
                <Field data-invalid={Boolean(errors.repoUrl)}>
                  <FieldLabel htmlFor="repoUrl">Repo / preview URL</FieldLabel>
                  <Input
                    id="repoUrl"
                    type="url"
                    placeholder="https://github.com/you/project"
                    aria-invalid={Boolean(errors.repoUrl)}
                    {...register('repoUrl')}
                  />
                  <FieldError errors={[errors.repoUrl]} />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="images">Screenshots</FieldLabel>
                <Input
                  id="images"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={(event) =>
                    setImages(Array.from(event.target.files ?? []))
                  }
                />
                <FieldDescription>
                  Up to 5 images, 5 MB each.
                  {mode === 'edit'
                    ? ' Selecting new images replaces the existing ones.'
                    : ''}
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="setupNotes">Setup notes</FieldLabel>
                <Textarea
                  id="setupNotes"
                  rows={3}
                  placeholder="Install steps, dependencies, known limitations."
                  {...register('setupNotes')}
                />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rights and handover</CardTitle>
            <CardDescription>
              What the buyer gets and how the transfer happens.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="licenceTerms">Licence / sale terms</FieldLabel>
                <Textarea id="licenceTerms" rows={3} {...register('licenceTerms')} />
              </Field>
              <Field>
                <FieldLabel htmlFor="includedAssets">Included assets</FieldLabel>
                <Textarea
                  id="includedAssets"
                  rows={3}
                  placeholder="Source code, designs, domains, accounts, docs..."
                  {...register('includedAssets')}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="handoverMethod">Handover method</FieldLabel>
                  <Input
                    id="handoverMethod"
                    placeholder="Repo invite, zip download, account transfer"
                    {...register('handoverMethod')}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="supportTerms">Support terms</FieldLabel>
                  <Input
                    id="supportTerms"
                    placeholder="e.g. 30 days of setup support"
                    {...register('supportTerms')}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="refundPolicy">Refund policy</FieldLabel>
                <Input id="refundPolicy" {...register('refundPolicy')} />
              </Field>
              <Field orientation="horizontal" data-invalid={Boolean(errors.ownershipDeclaration)}>
                <Controller
                  control={control}
                  name="ownershipDeclaration"
                  render={({ field }) => (
                    <Checkbox
                      id="ownershipDeclaration"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <div>
                  <FieldLabel htmlFor="ownershipDeclaration">
                    Ownership declaration
                  </FieldLabel>
                  <FieldDescription>
                    I own or have the right to sell this code, app, and included
                    assets, and the details above are accurate.
                  </FieldDescription>
                </div>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        {type === 'app' && (
          <Card>
            <CardHeader>
              <CardTitle>Live app metrics</CardTitle>
              <CardDescription>
                Optional and self-reported. Revenue checks come later.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field>
                    <FieldLabel htmlFor="monthlyRevenue">
                      Monthly revenue
                    </FieldLabel>
                    <Input
                      id="monthlyRevenue"
                      type="number"
                      min={0}
                      {...register('monthlyRevenue')}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="monthlyCosts">Monthly costs</FieldLabel>
                    <Input
                      id="monthlyCosts"
                      type="number"
                      min={0}
                      {...register('monthlyCosts')}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="monthlyTraffic">
                      Monthly traffic
                    </FieldLabel>
                    <Input
                      id="monthlyTraffic"
                      type="number"
                      min={0}
                      {...register('monthlyTraffic')}
                    />
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="reasonForSelling">
                    Reason for selling
                  </FieldLabel>
                  <Textarea
                    id="reasonForSelling"
                    rows={2}
                    {...register('reasonForSelling')}
                  />
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Checkout and contact</CardTitle>
            <CardDescription>
              Where buyers pay you directly. Dev Plaza never processes this
              payment.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.paymentLink)}>
                <FieldLabel htmlFor="paymentLink">Payment link</FieldLabel>
                <Input
                  id="paymentLink"
                  type="url"
                  placeholder="https://paystack.com/pay/..."
                  aria-invalid={Boolean(errors.paymentLink)}
                  {...register('paymentLink')}
                />
                <FieldDescription>
                  HTTPS only. Buyers see a safety warning before leaving Dev
                  Plaza.
                </FieldDescription>
                <FieldError errors={[errors.paymentLink]} />
              </Field>
              <Field orientation="horizontal">
                <Controller
                  control={control}
                  name="contactForPayment"
                  render={({ field }) => (
                    <Switch
                      id="contactForPayment"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
                <div>
                  <FieldLabel htmlFor="contactForPayment">
                    Contact for payment details
                  </FieldLabel>
                  <FieldDescription>
                    Use this if you have no checkout link yet.
                  </FieldDescription>
                </div>
              </Field>
              <Field data-invalid={Boolean(errors.contactLink)}>
                <FieldLabel htmlFor="contactLink">
                  Contact / booking link
                </FieldLabel>
                <Input
                  id="contactLink"
                  type="url"
                  placeholder="https://cal.com/you"
                  aria-invalid={Boolean(errors.contactLink)}
                  {...register('contactLink')}
                />
                <FieldError errors={[errors.contactLink]} />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="outline" disabled={saveListing.isPending}>
            {saveListing.isPending && <Loader2Icon className="animate-spin" />}
            Save draft
          </Button>
          <Button
            type="button"
            disabled={saveListing.isPending || atPlanLimit}
            onClick={handleSubmit(submit('publish'))}
          >
            {saveListing.isPending && <Loader2Icon className="animate-spin" />}
            {atPlanLimit
              ? `Limit reached (${usedSlots}/${planSpec.activeLimit})`
              : mode === 'create'
                ? 'Publish'
                : 'Save & publish'}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
