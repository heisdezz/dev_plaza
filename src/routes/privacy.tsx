import { createFileRoute } from '@tanstack/react-router'
import { PolicyPage } from '@/components/layout/policy-page'

export const Route = createFileRoute('/privacy')({
  component: () => (
    <PolicyPage
      title="Privacy Policy"
      summary="How we collect, protect, and retain account and verification data"
      sections={[
        {
          heading: '1. Data we collect',
          body: 'We collect account details (email, phone, password hash), public developer profile fields you choose to publish, listings, in-app messages, outbound link click metadata (listing, timestamp, destination domain), and verification application materials.',
        },
        {
          heading: '2. What we never collect',
          body: 'Dev Plaza never sees, collects, or stores card numbers, bank credentials, or payment details from off-platform buyer–seller sales.',
        },
        {
          heading: '3. Public vs private fields',
          body: 'Email addresses, phone numbers, and verification identity documents are never shown publicly. Only projected developer profile fields appear on public profile pages via the read-only public_profiles view.',
        },
        {
          heading: '4. Verification documents',
          body: 'Submitted identity and business registration files are stored with protected access, restricted strictly to the verification team, and retained only as long as required for verification, appeals, and legal obligations.',
        },
      ]}
    />
  ),
})
