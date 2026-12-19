import { createFileRoute } from '@tanstack/react-router'
import { PolicyPage } from '@/components/layout/policy-page'

export const Route = createFileRoute('/policies/payment-disclaimer')({
  component: () => (
    <PolicyPage
      title="Off-Platform Payment Disclaimer"
      summary="How buyer–seller transactions work outside Dev Plaza"
      sections={[
        {
          heading: 'Dev Plaza does not process buyer–seller payments',
          body: 'All sales between buyers and sellers take place directly on the seller’s external checkout or payment link (such as Paystack, Flutterwave, Stripe, Lemon Squeezy, or Gumroad). Dev Plaza never holds funds, acts as escrow, issues refunds, or resolves chargebacks.',
        },
        {
          heading: 'Before you pay a seller',
          body: '• Check the seller’s verification tier and listing badges (Ownership, Build, Demo).\n• Ask for a live walkthrough or proof of repository/domain control in chat.\n• Verify the destination domain shown in our unskippable redirect warning.\n• Understand that seller refund policies and handover terms are solely between you and the seller.',
        },
        {
          heading: 'Disputes & unsafe links',
          body: 'If a payment link looks suspicious or malicious, report it immediately so we can disable it and investigate. For completed transactions, contact the seller and the payment provider you used.',
        },
      ]}
    />
  ),
})
