'use client';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ProductPhoto } from '@shree/contracts';

export function ProductGallery({
  images,
  fallback,
}: {
  images: ProductPhoto[];
  fallback: ReactNode;
}) {
  const primaryIndex = Math.max(
    0,
    images.findIndex((i) => i.primary),
  );
  const [index, setIndex] = useState(primaryIndex);

  if (!images.length) {
    return (
      <div className="panel pdp-gallery">
        <div className="pdp-gallery-empty">
          {fallback}
          <p>Product photo unavailable</p>
        </div>
      </div>
    );
  }

  const safeIndex = index < images.length ? index : 0;
  const active = images[safeIndex];
  const multiple = images.length > 1;

  function move(next: number) {
    const wrapped = ((next % images.length) + images.length) % images.length;
    setIndex(wrapped);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!multiple) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      move(safeIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      move(safeIndex - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      move(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      move(images.length - 1);
    }
  }

  return (
    <div
      className="panel pdp-gallery"
      role={multiple ? 'region' : undefined}
      aria-label={multiple ? 'Product images' : undefined}
      onKeyDown={handleKeyDown}
    >
      <figure className="pdp-stage">
        <div className="pdp-stage-frame">
          <Image
            unoptimized
            src={'/placeholders/' + active.view + '.svg'}
            fill
            sizes="(max-width: 1023px) 100vw, 55vw"
            alt={active.alt}
            className="pdp-stage-img"
            preload={safeIndex === primaryIndex}
          />
          {multiple && (
            <>
              <button
                type="button"
                className="pdp-nav pdp-nav-prev"
                aria-label="Previous image"
                onClick={() => move(safeIndex - 1)}
              >
                <ChevronLeft size={20} aria-hidden />
              </button>
              <button
                type="button"
                className="pdp-nav pdp-nav-next"
                aria-label="Next image"
                onClick={() => move(safeIndex + 1)}
              >
                <ChevronRight size={20} aria-hidden />
              </button>
            </>
          )}
        </div>
        <figcaption className="pdp-caption">
          <span>{active.primary ? 'Primary · Illustration only' : 'Illustration only'}</span>
          {multiple && (
            <span className="pdp-counter" aria-live="polite">
              {safeIndex + 1} of {images.length}
            </span>
          )}
        </figcaption>
      </figure>

      {multiple && (
        <div className="pdp-thumbs" role="group" aria-label="Choose product view">
          {images.map((img, i) => {
            const selected = i === safeIndex;
            return (
              <button
                key={img.id}
                type="button"
                className="pdp-thumb"
                aria-label={'View image ' + (i + 1) + ': ' + img.alt}
                aria-pressed={selected}
                onClick={() => setIndex(i)}
              >
                <Image
                  unoptimized
                  src={'/placeholders/' + img.view + '.svg'}
                  width={90}
                  height={64}
                  alt=""
                  className="pdp-thumb-img"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
