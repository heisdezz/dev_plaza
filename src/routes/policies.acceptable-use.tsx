import { createFileRoute } from '@tanstack/react-router'
import { PolicyPage } from '@/components/layout/policy-page'

export const Route = createFileRoute('/policies/acceptable-use')({
  component: () => (
    <PolicyPage
      title="Acceptable Use Policy"
      summary="Prohibited listings, links, and behaviour on Dev Plaza"
      sections={[
        {
          heading: 'Prohibited items',
          body: '• Stolen, leaked, cracked, nulled, or unlicensed code or assets.\n• Malware, spyware, phishing kits, credential dumps, or tools whose primary purpose is harm.\n• Fake demos, fabricated revenue or traffic claims, or misrepresented ownership.\n• Reselling templates or themes in breach of their licence.\n• Abuse, hate, CSAM, illegal goods, or spam/duplicate listings.',
        },
        {
          heading: 'External links & branding',
          body: 'Payment links must use HTTPS and must not rely on URL shorteners. Sellers may never ask buyers to pay "through Dev Plaza", claim Dev Plaza buyer protection, or display Dev Plaza branding on external checkout pages.',
        },
        {
          heading: 'Response times',
          body: 'We aim to acknowledge reports within 24 hours and act on clearly harmful listings within 72 hours. Active phishing and severe abuse are escalated immediately.',
        },
      ]}
    />
  ),
})
