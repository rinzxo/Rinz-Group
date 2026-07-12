import { mockNewsArticles, mockSite } from '../data/mockSite.js'
import {
  createOrUpdateEntry,
  createOrUpdateNews,
  createOrUpdatePerson,
  updateCompanyContent,
  updateLogoLibraryContent,
} from '../services/portfolioService.js'

function logStep(message) {
  console.log(`[seed] ${message}`)
}

async function main() {
  logStep('Seeding company profile...')
  await updateCompanyContent({
    ...mockSite.company,
    logo_library: mockSite.logo_library,
  })

  logStep('Seeding logo library...')
  await updateLogoLibraryContent(mockSite.logo_library ?? [])

  logStep('Seeding portfolio entries...')
  for (const entry of mockSite.entries ?? []) {
    await createOrUpdateEntry('', entry)
    logStep(`  saved entry: ${entry.slug}`)
  }

  logStep('Seeding people...')
  for (const person of mockSite.people ?? []) {
    await createOrUpdatePerson('', person)
    logStep(`  saved person: ${person.slug}`)
  }

  logStep('Seeding news...')
  for (const article of mockNewsArticles ?? []) {
    await createOrUpdateNews('', article)
    logStep(`  saved news: ${article.slug}`)
  }

  logStep('Seed complete.')
}

main().catch((error) => {
  console.error('[seed] Failed to seed mock data.')
  console.error(error instanceof Error ? error.stack || error.message : error)
  process.exitCode = 1
})
