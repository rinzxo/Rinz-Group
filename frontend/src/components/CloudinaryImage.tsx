type CloudinaryImageProps = {
  publicId: string
  alt: string
  className?: string
  width?: number
}

const FALLBACK_CLOUD_NAME = 'demo'

export function CloudinaryImage({
  publicId,
  alt,
  className = '',
  width = 1600,
}: CloudinaryImageProps) {
  const imageId = publicId || 'docs/shoes'
  const isDirectUrl =
    imageId.startsWith('http://') ||
    imageId.startsWith('https://') ||
    imageId.startsWith('/')

  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? FALLBACK_CLOUD_NAME
  const src = isDirectUrl
    ? imageId
    : `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,w_${width}/${imageId}`

  return <img src={src} alt={alt} className={className} loading="lazy" />
}
