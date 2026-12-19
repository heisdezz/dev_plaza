import { createFileRoute } from '@tanstack/react-router'
import { PolicyPage } from '@/components/layout/policy-page'

export const Route = createFileRoute('/policies/takedown')({
  component: () => (
    <PolicyPage
      title="Copyright & Takedown Process"
      summary="How rights holders can submit takedown and counter-notices"
      showTakedownForm
      sections={[
        {
          heading: 'Filing a takedown notice',
          body: 'If a listing infringes your copyright or redistributes leaked/stolen code, submit a takedown notice with the listing ID, proof that you own the original work, and a contact email.',
        },
        {
          heading: 'Counter-notices & appeals',
          body: 'Affected sellers are notified and may submit a counter-notice with supporting licence or authorship evidence. Successful appeals restore listings and badges where appropriate.',
        },
        {
          heading: 'Repeat infringers',
          body: 'Accounts with repeated upheld infringement notices are permanently suspended.',
        },
      ]}
    />
  ),
})
