import { useEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * A still that starts moving once it is on screen. Without a clip, or for
 * visitors who ask for less motion or less data, it stays a still.
 */
export function MovingPicture({
  src,
  clip,
  alt,
  active = true,
  loading = 'lazy',
  className,
  ...props
}: {
  src: string;
  clip?: string;
  alt: string;
  /** Off while the picture is hidden behind another one. */
  active?: boolean;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low';
  className?: string;
  style?: CSSProperties;
}) {
  const image = useRef<HTMLImageElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const element = video.current ?? image.current;
    if (!clip || !active || !element) return;
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (
      connection?.saveData ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setMoving(true);
      // A browser may refuse to autoplay; the poster then stays up.
      if (entry.isIntersecting) void video.current?.play().catch(() => {});
      else video.current?.pause();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (element instanceof HTMLVideoElement) element.pause();
    };
  }, [clip, active, moving]);

  if (clip && moving)
    return (
      <video
        ref={video}
        src={clip}
        poster={src}
        aria-label={alt || undefined}
        aria-hidden={!alt || undefined}
        muted
        loop
        playsInline
        disablePictureInPicture
        preload="none"
        className={className}
        style={props.style}
      />
    );
  return (
    <img
      ref={image}
      src={src}
      alt={alt}
      loading={loading}
      width={1280}
      height={720}
      className={className}
      {...props}
    />
  );
}
