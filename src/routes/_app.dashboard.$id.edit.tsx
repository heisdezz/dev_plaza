import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ListingForm } from '@/components/listings/listing-form'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getPocketBaseClient,
  getPocketBaseErrorMessage,
} from '@/lib/pocketbase'

export const Route = createFileRoute('/_app/dashboard/$id/edit')({
  component: EditListingPage,
})

function EditListingPage() {
  const { id } = Route.useParams()

  const listingQuery = useQuery({
    queryKey: ['listing', id],
    queryFn: () => getPocketBaseClient().collection('listings').getOne(id),
  })

  if (listingQuery.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (listingQuery.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Could not load listing</CardTitle>
          <CardDescription>
            {getPocketBaseErrorMessage(listingQuery.error)}
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return <ListingForm mode="edit" listing={listingQuery.data} />
}
