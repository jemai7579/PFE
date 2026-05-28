import { useEffect, useState } from "react";
import { fetchProtectedPhoto } from "../lib/api";

export function SecureRoomPhoto({ alt, className, photoId, token }) {
  const [source, setSource] = useState("");
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    setSource("");
    setHasError(false);
    fetchProtectedPhoto(photoId, token)
      .then((blob) => {
        if (active) {
          objectUrl = window.URL.createObjectURL(blob);
          setSource(objectUrl);
        }
      })
      .catch(() => {
        if (active) {
          setHasError(true);
        }
      });

    return () => {
      active = false;
      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl);
      }
    };
  }, [photoId, token]);

  if (hasError) {
    return <div className={`${className} grid place-items-center bg-slate-100 text-sm text-slate-500`}>Preview unavailable</div>;
  }

  if (!source) {
    return <div aria-label="Loading photo preview" className={`${className} animate-pulse bg-slate-100`} />;
  }

  return <img alt={alt} className={className} src={source} />;
}
