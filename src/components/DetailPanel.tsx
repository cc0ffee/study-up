import { ctaLineColor } from "../lib/cta"
import type { NearestStation, Spot } from "../types/types"

interface DetailPanelProps {
  spot: Spot | null
  nearestCta?: NearestStation | null
  ctaLoading?: boolean
  onClose: () => void
}

export function DetailPanel({
  spot,
  nearestCta = null,
  ctaLoading = false,
  onClose,
}: DetailPanelProps) {
  if (!spot) return null

  const mapsUrl =
    spot.gMapLink ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot.name} Chicago`)}`
  const typeKey = (spot.locationType ?? "CAFE").toLowerCase()

  return (
    <aside className="detail-panel" aria-label={spot.name}>
      <div className="detail-header">
        <div className="detail-title-group">
          <div className="detail-type-row">
            <span
              className={`type-dot type-dot--${typeKey}`}
              aria-hidden="true"
            />
            <span className="detail-type">{typeKey}</span>
            {spot.neighborhood && (
              <>
                <span aria-hidden="true">·</span>
                <span>{spot.neighborhood}</span>
              </>
            )}
          </div>
          <h2 className="detail-name">{spot.name}</h2>
        </div>

        <button
          type="button"
          className="detail-close"
          onClick={onClose}
          aria-label="Close details"
        >
          &times;
        </button>
      </div>

      {spot.address && <div className="detail-address">{spot.address}</div>}

      {spot.description && (
        <p className="detail-description">{spot.description}</p>
      )}

      <div className="detail-stats">
        {spot.hasWifi != null && (
          <div className="detail-stat">
            <span>WiFi</span>
            <strong>{spot.hasWifi ? "Yes" : "No"}</strong>
          </div>
        )}
        {spot.hasOutlets != null && (
          <div className="detail-stat">
            <span>Outlets</span>
            <strong>{spot.hasOutlets ? "Yes" : "No"}</strong>
          </div>
        )}
        {spot.quietLevel != null && (
          <div className="detail-stat">
            <span>Quiet</span>
            <strong>{spot.quietLevel}/5</strong>
          </div>
        )}
        {spot.seatingLevel && (
          <div className="detail-stat">
            <span>Seating</span>
            <strong>{spot.seatingLevel.toLowerCase()}</strong>
          </div>
        )}
      </div>

      <div className="cta-nearby">
        <div className="filter-label">Nearest CTA</div>

        {ctaLoading && (
          <div className="cta-loading">Finding nearest station…</div>
        )}

        {!ctaLoading && nearestCta && (
          <div className="cta-station-row">
            <div>
              <div className="cta-station-name">{nearestCta.station.name}</div>
              <div className="cta-station-distance">
                {nearestCta.distanceMiles.toFixed(1)} mi away
              </div>
            </div>

            {nearestCta.station.lines.length > 0 && (
              <div className="cta-lines-list">
                {nearestCta.station.lines.map((line) => (
                  <span key={line} className="cta-line-pill">
                    <span
                      className="cta-line-dot"
                      style={{ backgroundColor: ctaLineColor(line) }}
                      aria-hidden="true"
                    />
                    {line}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {!ctaLoading && !nearestCta && (
          <div className="cta-loading">CTA data unavailable.</div>
        )}
      </div>

      {spot.tags.length > 0 && (
        <div className="detail-tags">
          {spot.tags.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      )}

      <a
        className="detail-link"
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span>Open in Maps</span>
        <span className="ext-arrow" aria-hidden="true">
          &#8599;
        </span>
      </a>
    </aside>
  )
}
