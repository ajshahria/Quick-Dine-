import { useState } from "react";
import { FALLBACK_IMAGE, imageSrcSet } from "../lib/images.ts";

interface RestaurantImageProps {
    src?: string;
    alt: string;
    className?: string;
    /** How wide the image is shown, so the browser can pick the smallest file that fits. */
    sizes: string;
    priority?: boolean;
}

export default function RestaurantImage({ src, alt, className, sizes, priority = false }: RestaurantImageProps) {
    const [failedSrc, setFailedSrc] = useState<string>();
    const usable = src && failedSrc !== src;

    return (
        <img
            src={usable ? src : FALLBACK_IMAGE}
            srcSet={usable ? imageSrcSet(src) : undefined}
            sizes={sizes}
            alt={alt}
            className={className}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            onError={() => setFailedSrc(src)}
        />
    );
}
