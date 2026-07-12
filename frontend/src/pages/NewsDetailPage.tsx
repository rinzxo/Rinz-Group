import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CloudinaryImage } from '../components/CloudinaryImage'
import { Reveal } from '../components/Reveal'
import { NewsDetailSkeleton } from '../components/Skeleton'
import { useUiText } from '../i18n/useUiText'
import { getNewsArticle, getNewsData } from '../services/site'
import type { NewsArticleDetail, NewsArticleSummary } from '../types/portfolio'

export function NewsDetailPage() {
  const { slug = '' } = useParams()
  const { locale, strings } = useUiText()
  const requestKey = `${locale}:${slug}`
  const [pageState, setPageState] = useState<{
    key: string
    article: NewsArticleDetail | null
    related: NewsArticleSummary[]
    status: 'loading' | 'ready' | 'not-found'
  }>({
    key: requestKey,
    article: null,
    related: [],
    status: 'loading',
  })

  useEffect(() => {
    let active = true

    const load = async () => {
      const [articleData, allNews] = await Promise.all([getNewsArticle(slug, locale), getNewsData(locale)])

      if (!active) {
        return
      }

      if (!articleData) {
        setPageState({
          key: requestKey,
          article: null,
          related: [],
          status: 'not-found',
        })
        return
      }

      setPageState({
        key: requestKey,
        article: articleData,
        related: allNews.filter((item) => articleData.related_slugs.includes(item.slug)).slice(0, 2),
        status: 'ready',
      })
    }

    void load()

    return () => {
      active = false
    }
  }, [locale, requestKey, slug])

  if (pageState.key !== requestKey || pageState.status === 'loading') {
    return <NewsDetailSkeleton />
  }

  const { article, related, status } = pageState

  if (status === 'not-found' || !article) {
    return (
      <main className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-6 py-24 sm:px-10 lg:px-12">
        <div className="glass-panel max-w-xl rounded-[30px] p-8 text-center">
          <p className="text-xs tracking-[0.35em] text-white/42 uppercase">404</p>
          <h1 className="mt-4 font-[var(--font-display)] text-4xl text-white">{strings.articleNotFound}</h1>
          <Link to="/news" className="mt-6 inline-block text-sm text-white/70 underline">
            {strings.backToNews}
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-24 sm:px-10 lg:px-12">
      <Reveal className="glass-panel overflow-hidden rounded-[34px]">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
          <div className="p-6 sm:p-8 lg:p-12">
            <p className="text-xs tracking-[0.35em] text-white/42 uppercase">{article.category}</p>
            <h1 className="mt-5 max-w-4xl font-[var(--font-display)] text-5xl leading-none tracking-[-0.06em] text-white sm:text-7xl">
              {article.title}
            </h1>
            <div className="mt-6 flex flex-wrap gap-4 text-sm text-white/52">
              <span>{article.published_at}</span>
              <span>{article.read_time}</span>
            </div>
          </div>
          <div className="border-t border-white/10 lg:border-t-0 lg:border-l">
            <CloudinaryImage
              publicId={article.cloudinary_public_id}
              alt={article.title}
              className="h-full min-h-[320px] w-full object-cover"
            />
          </div>
        </div>
      </Reveal>

      <section className="mt-10 grid gap-4 lg:grid-cols-[1fr_0.6fr]">
        <Reveal className="glass-panel rounded-[28px] p-6 sm:p-8">
          <div
            className="article-body text-sm leading-8 text-white/72 sm:text-base"
            dangerouslySetInnerHTML={{ __html: article.body_html }}
          />
        </Reveal>

        <Reveal className="glass-panel rounded-[28px] p-6 sm:p-8" delay={0.08}>
          <p className="text-xs tracking-[0.35em] text-white/45 uppercase">{strings.relatedArticles}</p>
          <div className="mt-6 space-y-4">
            {related.map((item) => (
              <Link
                key={item.slug}
                to={`/news/${item.slug}`}
                className="block rounded-[22px] border border-white/10 bg-white/4 p-4 transition-colors hover:bg-white/8"
              >
                <p className="text-[10px] tracking-[0.35em] text-white/42 uppercase">
                  {item.category}
                </p>
                <h2 className="mt-3 text-xl text-white">{item.title}</h2>
                <p className="mt-3 text-sm leading-7 text-white/60">{item.excerpt}</p>
              </Link>
            ))}
          </div>
        </Reveal>
      </section>
    </main>
  )
}
