import { createFileRoute } from '@tanstack/react-router'
import { PolicyPage } from '@/components/layout/policy-page'

export const Route = createFileRoute('/policies/ownership')({
  component: () => (
    <PolicyPage
      title="Ownership & Licensing Rules"
      summary="Requirements for listing codebases, apps, and exclusive transfers"
      sections={[
        {
          heading: 'Mandatory ownership declaration',
          body: 'Every seller must sign the ownership declaration confirming they own or hold the right to sell the listed source code, designs, domains, accounts, and included assets.',
        },
        {
          heading: 'Exclusive / full-transfer sales',
          body: 'Listings offered on an exclusive or full-transfer basis cannot go live until they pass an Ownership Check and manual review demonstrating control of the repository, domain, or business.',
        },
        {
          heading: 'Listing badges',
          body: 'Ownership, Build, and Demo badges apply to a specific version of a listing and expire after 12 months. Material changes to the product, ownership, licence, or handover terms require a recheck.',
        },
      ]}
    />
  ),
})
