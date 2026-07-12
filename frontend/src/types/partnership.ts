export type PartnershipTierLevel = 'UMKM' | 'NETWORK' | 'ENTERPRISE'

export type PartnershipTier = {
  id: string
  level: PartnershipTierLevel
  title: string
  description: string
  requirements: string[]
  benefits: string[]
  cta_label: string
}
