import Image, { type ImageProps } from "next/image";

function canOptimize(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const host = new URL(src).hostname;
    return host.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

/**
 * Image wrapper for CMS-managed URLs. Optimizes local and Vercel Blob images
 * with next/image; falls back to a standard image for other external hosts.
 */
export function AppImage({ src, alt, fill, className, sizes, priority, width, height }: {
  src: string;
  alt: string;
  fill?: boolean;
  className?: string;
  sizes?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}) {
  if (canOptimize(src)) {
    const props: ImageProps = fill
      ? { src, alt, fill: true, className, sizes, priority }
      : { src, alt, width: width ?? 800, height: height ?? 600, className, sizes, priority };
    return <Image {...props} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} loading={priority ? "eager" : "lazy"} decoding="async" />;
}
