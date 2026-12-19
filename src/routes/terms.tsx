import { createFileRoute } from '@tanstack/react-router'
import { PolicyPage } from '@/components/layout/policy-page'

export const Route = createFileRoute('/terms')({
  component: () => (
    <PolicyPage
      title="Terms of Service"
      summary="Rules for using Dev Plaza as a buyer, seller, or visitor"
      sections={[
        {
          heading: '1. Role of Dev Plaza',
          body: 'Dev Plaza is a classifieds marketplace where developers list codebases, apps, and micro-SaaS businesses and connect directly with buyers. Dev Plaza is never a party to a buyer–seller transaction, does not hold escrow, and does not guarantee refunds.',
        },
        {
          heading: '2. Accounts & Verification',
          body: 'One account can act as both buyer and seller. Verification tiers (Basic, Verified Developer, Verified Business) indicate specific checks performed at the time of review. They do not warrant code quality, fitness for purpose, or transaction safety.',
        },
        {
          heading: '3. Platform Fees',
          body: 'Dev Plaza charges only its own fees for seller subscriptions (Pro, Studio), listing boosts, and verification applications. These fees are separate from buyer–seller sales and are generally non-refundable once billed or once review begins.',
        },
        {
          heading: '4. Enforcement',
          body: 'We may request edits, pause or remove listings, disable unsafe payment links, restrict features, or suspend accounts that violate our policies or applicable law.',
        },
      ]}
    />
  ),
})
