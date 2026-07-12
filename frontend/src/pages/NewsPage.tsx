import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CloudinaryImage } from '../components/CloudinaryImage'
import { Reveal } from '../components/Reveal'
import { useUiText } from '../i18n/useUiText'
import { getNewsData } from '../services/site'
import type { NewsArticleSummary } from '../types/portfolio'

export function NewsPage() {
  const [articles, setArticles] = useState<NewsArticleSummary[]>([])
  const { locale, strings } = useUiText()

  useEffect(() => {
    let active = true

    setArticles([])
    void getNewsData(locale).then((items) => {
      if (active) {
        setArticles(items)
      }
    })

    return () => {
      active = false
    }
  }, [locale])

  return (
    <main className="mx-auto max-w-7xl px-6 py-24 sm:px-10 lg:px-12">
      <Reveal className="glass-panel rounded-[34px] px-6 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
        <p className="text-xs tracking-[0.45em] text-white/45 uppercase">{strings.news}</p>
        <h1 className="mt-5 max-w-4xl font-[var(--font-display)] text-5xl leading-none tracking-[-0.06em] text-white sm:text-7xl">
          {strings.newsPageTitle}
        </h1>
      </Reveal>

      <section className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {articles.map((article, index) => (
          <Reveal key={article.slug} delay={0.08 + index * 0.06}>
            <Link
              to={`/news/${article.slug}`}
              className="glass-panel group block overflow-hidden rounded-[28px] p-5 sm:p-6"
            >
              <div className="mb-6 overflow-hidden rounded-[22px] border border-white/10">
                <CloudinaryImage
                  publicId={article.cloudinary_public_id}
                  alt={article.title}
                  className="h-56 w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-[10px] tracking-[0.35em] text-white/42 uppercase">
                  {article.category}
                </span>
                <span className="text-xs text-white/48">{article.read_time}</span>
              </div>

              <h2 className="mt-4 font-[var(--font-display)] text-3xl tracking-[-0.04em] text-white">
                {article.title}
              </h2>
              <p className="mt-4 text-sm leading-7 text-white/62">{article.excerpt}</p>
              <p className="mt-6 text-sm text-white/48">{article.published_at}</p>
            </Link>
          </Reveal>
        ))}
      </section>
    </main>
  )
}
