import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useUiText } from '../i18n/useUiText'
import type { CoverageMap, CoverageProvince } from '../types/portfolio'

const SVG_MAP_PATH = '/assets/maps/id.svg?v=coverage-map-v4'
const FIT_ZOOM = 0.84
const MIN_ZOOM = FIT_ZOOM
const MAX_ZOOM = 2.75

const SVG_PROVINCE_ID_MAP: Record<string, string> = {
  ACEH: 'IDAC',
  SUMUT: 'IDSU',
  SUMBAR: 'IDSB',
  RIAU: 'IDRI',
  JAMBI: 'IDJA',
  SUMSEL: 'IDSS',
  BENGKULU: 'IDBE',
  LAMPUNG: 'IDLA',
  KEPRI: 'IDKR',
  BABEL: 'IDBB',
  BANTEN: 'IDBT',
  DKI: 'IDJK',
  JABAR: 'IDJB',
  JATENG: 'IDJT',
  DIY: 'IDYO',
  JATIM: 'IDJI',
  BALI: 'IDBA',
  NTB: 'IDNB',
  NTT: 'IDNT',
  KALBAR: 'IDKB',
  KALTENG: 'IDKT',
  KALSEL: 'IDKS',
  KALTIM: 'IDKI',
  KALUT: 'IDKU',
  SULUT: 'IDSA',
  GORONTALO: 'IDGO',
  SULTENG: 'IDST',
  SULBAR: 'IDSR',
  SULSEL: 'IDSN',
  SULTRA: 'IDSG',
  MALUKU: 'IDMA',
  MALUT: 'IDMU',
  PAPBAR: 'IDPB',
  PAPUA: 'IDPA',
}

type CoverageProvinceWithSvg = CoverageProvince & {
  svgId: string
}

type PanPosition = {
  x: number
  y: number
}

type PointerSnapshot = {
  x: number
  y: number
}

type ViewportSize = {
  width: number
  height: number
}



function normalizeSvgMarkup(markup: string) {
  return markup
    .replace(/<\?xml[\s\S]*?\?>/i, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<g id="points">[\s\S]*?<\/g>/i, '')
    .replace(/<circle[\s\S]*?<\/circle>/gi, '')
    .replace(/viewbox="[^"]*"/i, 'viewBox="32 -4 940 374"')
    .replace('fill="#6f9c76"', 'fill="none"')
    .replace('stroke="#ffffff"', 'stroke="rgba(255,255,255,0.12)"')
}

function paintProvince(
  provincePath: SVGElement,
  options: {
    isCovered: boolean
    isHovered: boolean
  },
) {
  const { isCovered, isHovered } = options

  const fill = isCovered ? (isHovered ? '#d0b06f' : '#666d67') : '#1d2123'
  const stroke = isCovered ? (isHovered ? '#ead9b1' : '#858d85') : '#31363a'
  const opacity = isHovered ? '1' : isCovered ? '0.82' : '0.44'

  provincePath.setAttribute('fill', fill)
  provincePath.setAttribute('stroke', stroke)
  provincePath.setAttribute('stroke-width', isHovered ? '1.5' : '1')
  provincePath.setAttribute('opacity', opacity)
  provincePath.style.setProperty('fill', fill, 'important')
  provincePath.style.setProperty('stroke', stroke, 'important')
  provincePath.style.setProperty(
    'stroke-width',
    isHovered ? '1.5' : '1',
    'important',
  )
  provincePath.style.setProperty('opacity', opacity, 'important')
  provincePath.style.transition =
    'fill 250ms ease, stroke 250ms ease, opacity 250ms ease, transform 250ms ease'
  provincePath.style.transformBox = 'fill-box'
  provincePath.style.transformOrigin = 'center'
  provincePath.style.transform = isHovered ? 'scale(1.008)' : 'scale(1)'
  provincePath.style.cursor = isCovered ? 'pointer' : 'default'
  
  if (isHovered && isCovered) {
    provincePath.parentNode?.appendChild(provincePath) // bring to front
  }
}

export function IndonesiaCoverageSection({ coverageMap }: { coverageMap?: CoverageMap }) {
  const { strings } = useUiText()
  const mapViewportRef = useRef<HTMLDivElement | null>(null)
  const mapRootRef = useRef<HTMLDivElement | null>(null)
  const cleanupListenersRef = useRef<Array<() => void>>([])
  const activePointersRef = useRef<Map<number, PointerSnapshot>>(new Map())
  const interactionRef = useRef(false)
  const rightMouseZoomRef = useRef(false)
  const dragStateRef = useRef<{
    pointerId: number | null
    startX: number
    startY: number
    originX: number
    originY: number
    originScale: number
    pinchDistance: number
    pinchMidpointX: number
    pinchMidpointY: number
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    originScale: 1,
    pinchDistance: 0,
    pinchMidpointX: 0,
    pinchMidpointY: 0,
  })

  const [svgMarkup, setSvgMarkup] = useState<string>('')
  const [hoveredProvinceCode, setHoveredProvinceCode] = useState<string | null>(null)
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 })
  const [panPosition, setPanPosition] = useState<PanPosition>({ x: 0, y: 0 })
  const [zoomLevel, setZoomLevel] = useState(FIT_ZOOM)
  const [isDragging, setIsDragging] = useState(false)
  const [viewportSize, setViewportSize] = useState<ViewportSize>({ width: 0, height: 0 })

  const mappedProvinces = useMemo(() => {
    if (!coverageMap?.provinces?.length) {
      return []
    }

    return coverageMap.provinces
      .map((province) => {
        const svgId = SVG_PROVINCE_ID_MAP[province.province_code]
        if (!svgId) return null
        return { ...province, svgId }
      })
      .filter((province): province is CoverageProvinceWithSvg => Boolean(province))
  }, [coverageMap])

  const activeProvinces = useMemo(
    () => mappedProvinces.filter((province) => province.status === 'active'),
    [mappedProvinces],
  )

  useEffect(() => {
    const viewportNode = mapViewportRef.current
    if (!viewportNode) return

    const resizeObserver = new ResizeObserver((entries) => {
      const nextEntry = entries[0]
      if (!nextEntry) return
      setViewportSize({
        width: nextEntry.contentRect.width,
        height: nextEntry.contentRect.height,
      })
    })

    resizeObserver.observe(viewportNode)
    return () => resizeObserver.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadSvg() {
      try {
        const response = await fetch(SVG_MAP_PATH, { cache: 'no-store' })
        if (!response.ok) return

        const markup = normalizeSvgMarkup(await response.text())
        if (!cancelled) setSvgMarkup(markup)
      } catch {
        if (!cancelled) setSvgMarkup('')
      }
    }

    void loadSvg()
    return () => { cancelled = true }
  }, [])

  const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))

  const clampPan = (nextPanPosition: PanPosition, nextZoomLevel: number) => {
    if (!viewportSize.width || !viewportSize.height) return nextPanPosition
    if (nextZoomLevel <= 1) return { x: 0, y: 0 }

    const maxOffsetX = (viewportSize.width * (nextZoomLevel - 1)) / 2
    const maxOffsetY = (viewportSize.height * (nextZoomLevel - 1)) / 2

    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextPanPosition.x)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextPanPosition.y)),
    }
  }

  useEffect(() => {
    cleanupListenersRef.current.forEach((cleanup) => cleanup())
    cleanupListenersRef.current = []

    const container = mapRootRef.current
    if (!container || !svgMarkup || mappedProvinces.length === 0) return

    const svgElement = container.querySelector('svg')
    if (!svgElement) return

    svgElement.setAttribute('role', 'img')
    svgElement.setAttribute('aria-label', 'Indonesia coverage map')
    svgElement.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    svgElement.setAttribute('viewBox', '32 -4 940 374')
    svgElement.style.width = '100%'
    svgElement.style.height = '100%'
    svgElement.style.display = 'block'
    svgElement.style.overflow = 'visible'

    const featureGroup = svgElement.querySelector('#features') as SVGGElement | null
    if (featureGroup) {
      featureGroup.setAttribute('transform', 'translate(0 10) scale(1)')
    }

    const coveredCodes = new Set(activeProvinces.map((p) => p.province_code))

    svgElement.querySelectorAll('path').forEach((pathNode) => {
      const pathElement = pathNode as SVGElement
      const province = mappedProvinces.find((entry) => entry.svgId === pathElement.id)
      const isCovered = province ? coveredCodes.has(province.province_code) : false
      const isHovered = !isDragging && province?.province_code === hoveredProvinceCode

      paintProvince(pathElement, { isCovered, isHovered: Boolean(isHovered) })
      pathElement.style.pointerEvents = isDragging ? 'none' : isCovered ? 'auto' : 'none'

      if (!province || !isCovered) return

      const onMouseEnter = () => {
        if (!interactionRef.current) setHoveredProvinceCode(province.province_code)
      }

      const onMouseLeave = () => {
        if (!interactionRef.current) {
          setHoveredProvinceCode((current) => (current === province.province_code ? null : current))
        }
      }

      const onMouseMove = (e: MouseEvent) => {
        if (!isDragging) {
          const rect = mapViewportRef.current?.getBoundingClientRect()
          if (rect) {
            setTooltipPos({
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
            })
          }
        }
      }

      pathElement.addEventListener('mouseenter', onMouseEnter)
      pathElement.addEventListener('mouseleave', onMouseLeave)
      pathElement.addEventListener('mousemove', onMouseMove)

      cleanupListenersRef.current.push(() => {
        pathElement.removeEventListener('mouseenter', onMouseEnter)
        pathElement.removeEventListener('mouseleave', onMouseLeave)
        pathElement.removeEventListener('mousemove', onMouseMove)
      })
    })

    return () => {
      cleanupListenersRef.current.forEach((cleanup) => cleanup())
      cleanupListenersRef.current = []
    }
  }, [activeProvinces, hoveredProvinceCode, isDragging, mappedProvinces, svgMarkup])

  if (!coverageMap || mappedProvinces.length === 0 || activeProvinces.length === 0) {
    return null
  }

  const freezeSelection = () => {
    interactionRef.current = true
    setHoveredProvinceCode(null)
    setIsDragging(true)
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button === 2) {
      rightMouseZoomRef.current = true
      return
    }

    activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.currentTarget.setPointerCapture(event.pointerId)

    if (activePointersRef.current.size === 1) {
      dragStateRef.current.pointerId = event.pointerId
      dragStateRef.current.startX = event.clientX
      dragStateRef.current.startY = event.clientY
      dragStateRef.current.originX = panPosition.x
      dragStateRef.current.originY = panPosition.y
      freezeSelection()
      return
    }

    if (activePointersRef.current.size === 2) {
      const [firstPointer, secondPointer] = Array.from(activePointersRef.current.values())
      dragStateRef.current.pinchDistance = Math.hypot(
        secondPointer.x - firstPointer.x,
        secondPointer.y - firstPointer.y,
      )
      dragStateRef.current.pinchMidpointX = (firstPointer.x + secondPointer.x) / 2
      dragStateRef.current.pinchMidpointY = (firstPointer.y + secondPointer.y) / 2
      dragStateRef.current.originScale = zoomLevel
      dragStateRef.current.originX = panPosition.x
      dragStateRef.current.originY = panPosition.y
      dragStateRef.current.pointerId = null
      freezeSelection()
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(event.pointerId)) return

    activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (activePointersRef.current.size >= 2) {
      const [firstPointer, secondPointer] = Array.from(activePointersRef.current.values())
      const midpointX = (firstPointer.x + secondPointer.x) / 2
      const midpointY = (firstPointer.y + secondPointer.y) / 2
      const distance = Math.hypot(secondPointer.x - firstPointer.x, secondPointer.y - firstPointer.y)
      const nextZoomLevel = clampZoom(
        dragStateRef.current.originScale * (distance / (dragStateRef.current.pinchDistance || distance)),
      )

      setZoomLevel(nextZoomLevel)
      setPanPosition(
        clampPan(
          {
            x: dragStateRef.current.originX + (midpointX - dragStateRef.current.pinchMidpointX),
            y: dragStateRef.current.originY + (midpointY - dragStateRef.current.pinchMidpointY),
          },
          nextZoomLevel,
        ),
      )
      return
    }

    if (dragStateRef.current.pointerId !== event.pointerId) return

    setPanPosition(
      clampPan(
        {
          x: dragStateRef.current.originX + (event.clientX - dragStateRef.current.startX),
          y: dragStateRef.current.originY + (event.clientY - dragStateRef.current.startY),
        },
        zoomLevel,
      ),
    )
  }

  const releaseInteraction = () => {
    window.setTimeout(() => {
      interactionRef.current = false
    }, 60)
    setIsDragging(false)
  }

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button === 2) {
      rightMouseZoomRef.current = false
      return
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    activePointersRef.current.delete(event.pointerId)

    if (activePointersRef.current.size === 1) {
      const [remainingPointerId, remainingPointer] = Array.from(activePointersRef.current.entries())[0]
      dragStateRef.current.pointerId = remainingPointerId
      dragStateRef.current.startX = remainingPointer.x
      dragStateRef.current.startY = remainingPointer.y
      dragStateRef.current.originX = panPosition.x
      dragStateRef.current.originY = panPosition.y
      return
    }

    if (activePointersRef.current.size === 0) {
      dragStateRef.current.pointerId = null
      releaseInteraction()
    }
  }

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!rightMouseZoomRef.current) return

    event.preventDefault()
    interactionRef.current = true

    setZoomLevel((currentZoom) => {
      const nextZoomLevel = clampZoom(currentZoom + (event.deltaY < 0 ? 0.12 : -0.12))
      setPanPosition((currentPanPosition) => clampPan(currentPanPosition, nextZoomLevel))
      return nextZoomLevel
    })

    window.setTimeout(() => {
      interactionRef.current = false
    }, 80)
  }

  const updateZoomLevel = (delta: number) => {
    setZoomLevel((currentZoom) => {
      const nextZoomLevel = clampZoom(currentZoom + delta)
      setPanPosition((currentPanPosition) => clampPan(currentPanPosition, nextZoomLevel))
      return nextZoomLevel
    })
  }

  const resetViewport = () => {
    setZoomLevel(FIT_ZOOM)
    setPanPosition({ x: 0, y: 0 })
  }

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault()
  }

  const hoveredProvince = hoveredProvinceCode
    ? activeProvinces.find((p) => p.province_code === hoveredProvinceCode)
    : null

  return (
    <section className="mt-16 w-full max-w-[100vw] overflow-hidden">
      <div className="mx-auto flex flex-col gap-6 px-4 md:px-8 max-w-7xl">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.35em] text-white/38">{strings.connectedCoverage}</p>
          <h2 className="mt-4 font-(--font-display) text-4xl leading-tight tracking-[-0.05em] text-white sm:text-5xl lg:text-6xl">
            {coverageMap.title}
          </h2>
          <p className="mt-5 text-sm leading-7 text-white/60 sm:text-base">
            {coverageMap.description}
          </p>
        </div>

        <div
          ref={mapViewportRef}
          className="relative min-h-[400px] w-full overflow-hidden rounded-[40px] border border-white/5 bg-[radial-gradient(ellipse_at_center,rgba(30,35,40,0.4)_0%,rgba(10,12,14,0.95)_100%)] px-3 pb-6 pt-6 sm:min-h-[500px] sm:px-4 sm:pb-7 sm:pt-7 lg:min-h-[640px] lg:px-6 lg:pb-8 lg:pt-8"
        >
          {/* Map Controls */}
          <div className="absolute bottom-6 right-6 z-20 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => updateZoomLevel(0.18)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-lg text-white/70 backdrop-blur transition-colors hover:bg-white/10 hover:text-white"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => updateZoomLevel(-0.18)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-lg text-white/70 backdrop-blur transition-colors hover:bg-white/10 hover:text-white"
            >
              -
            </button>
            <button
              type="button"
              onClick={resetViewport}
              className="mt-2 flex h-10 w-10 items-center justify-center rounded-full border border-[#d0b06f]/20 bg-[#d0b06f]/10 text-xs text-[#ead9b1] backdrop-blur transition-colors hover:bg-[#d0b06f]/20"
            >
              ↺
            </button>
          </div>

          <div className="pointer-events-none absolute left-6 top-6 z-20 rounded-full border border-white/5 bg-white/5 px-4 py-2 backdrop-blur">
            <p className="text-[10px] uppercase tracking-[0.24em] text-white/50">{strings.dragMapPrompt}</p>
          </div>

          {svgMarkup ? (
            <div
              className={`relative z-10 flex h-full w-full items-center justify-center overflow-hidden ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onPointerLeave={() => { rightMouseZoomRef.current = false }}
              onWheel={handleWheel}
              onContextMenu={handleContextMenu}
              style={{ touchAction: 'none' }}
            >
              <div
                ref={mapRootRef}
                className="relative flex h-full w-full items-center justify-center [&_path]:vector-effect-non-scaling-stroke [&_svg]:mx-auto [&_svg]:my-auto [&_svg]:h-full [&_svg]:w-full [&_svg]:overflow-visible"
                style={{
                  transform: `translate(${panPosition.x}px, ${panPosition.y}px) scale(${zoomLevel})`,
                  transition: isDragging ? 'none' : 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                }}
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
            </div>
          ) : (
            <div className="flex h-full min-h-[320px] items-center justify-center rounded-[24px] border border-dashed border-white/12 text-sm text-white/56">
              Map asset unavailable.
            </div>
          )}

          {/* Floating Tooltip */}
          <AnimatePresence>
            {hoveredProvince && !isDragging && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.15 }}
                className="pointer-events-none absolute z-30 min-w-[180px] rounded-2xl border border-white/10 bg-black/60 p-4 backdrop-blur-md shadow-2xl"
                style={{
                  left: tooltipPos.x + 20,
                  top: tooltipPos.y + 20,
                  transform: 'translate(-0%, -0%)',
                }}
              >
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#d0b06f] font-semibold mb-1">
                  {hoveredProvince.province_code}
                </p>
                <h4 className="font-(--font-display) text-lg text-white mb-2 leading-tight">
                  {hoveredProvince.province_name}
                </h4>
                <div className="border-t border-white/10 pt-2 flex items-center justify-between">
                  <span className="text-xs text-white/50">{strings.cityCoverage}</span>
                  <span className="text-sm font-semibold text-white bg-white/10 rounded-md px-2 py-0.5">
                    {hoveredProvince.cities.length}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
