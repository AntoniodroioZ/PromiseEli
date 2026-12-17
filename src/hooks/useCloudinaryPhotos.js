import { useEffect, useState } from 'react';
import {
  buildCloudinaryImageUrl,
  buildCloudinaryOriginalUrl,
  fetchCloudinaryImagesByTag,
} from '../utils/cloudinary';

/**
 * Resuelve la foto de cada parada usando la siguiente prioridad:
 * 1. stop.photoUrl (URL directa)
 * 2. stop.cloudinaryPublicId (construye URL optimizada en Cloudinary)
 * 3. Foto emparejada por id/orden desde Cloudinary tag list (si enableTagAutoLoad = true)
 * 4. null -> la tarjeta renderiza un placeholder cósmico elegante sin errores
 */
export function useCloudinaryPhotos(stops, cloudinaryConfig) {
  const [resolvedMap, setResolvedMap] = useState(() => {
    const initial = {};
    const cloudName = cloudinaryConfig?.cloudName;
    stops.forEach((stop) => {
      if (stop.photoUrl) {
        initial[stop.id] = { thumb: stop.photoUrl, full: stop.photoUrl };
      } else if (stop.cloudinaryPublicId && cloudName) {
        initial[stop.id] = {
          thumb: buildCloudinaryImageUrl(cloudName, stop.cloudinaryPublicId, {
            width: 900,
            height: 620,
          }),
          full: buildCloudinaryOriginalUrl(cloudName, stop.cloudinaryPublicId),
        };
      }
    });
    return initial;
  });

  useEffect(() => {
    let active = true;
    const { cloudName, tag, enableTagAutoLoad } = cloudinaryConfig || {};
    if (!enableTagAutoLoad || !cloudName || !tag) return undefined;

    const needsAutoPhotos = stops.some(
      (stop) => !stop.photoUrl && !stop.cloudinaryPublicId
    );
    if (!needsAutoPhotos) return undefined;

    fetchCloudinaryImagesByTag(cloudName, tag).then((resources) => {
      if (!active || resources.length === 0) return;

      setResolvedMap((prev) => {
        const next = { ...prev };
        let fallbackCursor = 0;

        stops.forEach((stop) => {
          if (next[stop.id]) return;

          // Intenta encontrar coincidencia por nombre de archivo que contenga stop.id
          const matched = resources.find((res) =>
            res.publicId.toLowerCase().includes(stop.id.toLowerCase())
          );

          if (matched) {
            next[stop.id] = { thumb: matched.thumb, full: matched.full };
          } else if (fallbackCursor < resources.length) {
            const item = resources[fallbackCursor++];
            next[stop.id] = { thumb: item.thumb, full: item.full };
          }
        });

        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [stops, cloudinaryConfig]);

  return resolvedMap;
}
