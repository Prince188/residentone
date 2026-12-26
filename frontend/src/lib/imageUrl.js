/**
 * Rewrites Cloudinary image URLs to automatically deliver modern WebP/AVIF formats
 * (`f_auto,q_auto`) when supported by the browser, significantly cutting image payload size.
 */
export function optimizeImageUrl(url, { width } = {}) {
  if (!url || typeof url !== "string") return url;
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  if (url.includes("/upload/f_auto")) {
    return url;
  }
  const transforms = ["f_auto", "q_auto"];
  if (width) transforms.push(`w_${width}`);
  return url.replace("/upload/", `/upload/${transforms.join(",")}/`);
}
