const LOCAL = /^\/(?:images\/restaurants\/)?(restaurant_[1-8]|(?:cupstory|madgrill)-interior)\.(?:png|jpe?g)$/;
const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
export const FALLBACK_IMAGE = "/img/default-480.webp";

/** Smaller versions of a restaurant image, or undefined when none exist for that address. */
export function imageSrcSet(src: string | undefined): string | undefined {
    const local = src?.match(LOCAL);
    if (local) return [480, 960, 1600].map((w) => `/img/${local[1]}-${w}.webp ${w}w`).join(", ");
    const cloud = src?.match(CLOUDINARY);
    if (cloud) return [480, 960, 1600].map((w) => `${cloud[1]}f_auto,q_auto,c_limit,w_${w}/${cloud[2]} ${w}w`).join(", ");
    return undefined;
}
