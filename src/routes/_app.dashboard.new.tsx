import { createFileRoute } from '@tanstack/react-router'
import { ListingForm } from '@/components/listings/listing-form'

export const Route = createFileRoute('/_app/dashboard/new')({
  component: NewListingPage,
})

function NewListingPage() {
  return <ListingForm mode="create" />
}
