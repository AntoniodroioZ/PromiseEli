/**
 * Utilidades de Cloudinary alineadas con EliGifts (gallery-wall & vinyl-player).
 * Soporta:
 * 1. URL completa directa (photoUrl)
 * 2. publicId de Cloudinary con transformación automática (f_auto, q_auto, c_fill)
 * 3. Listado dinámico por tag: https://res.cloudinary.com/<cloudName>/image/list/<tag>.json
 */

export function buildCloudinaryImageUrl(cloudName, publicId, options = {}) {
  if (!cloudName || !publicId) return '';
  const { width = 960, height = 640, crop = 'fill', version, format } = options;

  const transforms = [`f_auto`, `q_auto`, `c_${crop}`];
  if (width) transforms.push(`w_${width}`);
  if (height) transforms.push(`h_${height}`);

  const versionSegment = version ? `v${version}/` : '';
  const extSegment = format && !publicId.endsWith(`.${format}`) ? `.${format}` : '';

  return `https://res.cloudinary.com/${cloudName}/image/upload/${transforms.join(',')}/${versionSegment}${publicId}${extSegment}`;
}

export function buildCloudinaryOriginalUrl(cloudName, publicId, { version, format } = {}) {
  if (!cloudName || !publicId) return '';
  const versionSegment = version ? `v${version}/` : '';
  const extSegment = format && !publicId.endsWith(`.${format}`) ? `.${format}` : '';
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto/${versionSegment}${publicId}${extSegment}`;
}

/**
 * Obtiene la lista de imágenes etiquetadas en Cloudinary (requiere Resource List habilitado
 * en Security settings de Cloudinary, igual que en EliGifts/projects/gallery-wall).
 */
export async function fetchCloudinaryImagesByTag(cloudName, tag) {
  if (!cloudName || !tag) return [];

  const listUrl = `https://res.cloudinary.com/${cloudName}/image/list/${encodeURIComponent(tag)}.json`;
  try {
    const response = await fetch(listUrl);
    if (!response.ok) {
      return [];
    }
    const data = await response.json();
    if (!Array.isArray(data?.resources)) return [];

    return data.resources.map((img) => ({
      publicId: img.public_id,
      version: img.version,
      format: img.format,
      thumb: buildCloudinaryImageUrl(cloudName, img.public_id, {
        width: 900,
        height: 620,
        version: img.version,
        format: img.format,
      }),
      full: buildCloudinaryOriginalUrl(cloudName, img.public_id, {
        version: img.version,
        format: img.format,
      }),
    }));
  } catch {
    return [];
  }
}
