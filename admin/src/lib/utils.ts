import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getProfileImageUrl(
  profileImage: string | undefined,
  isThumbnail: boolean = false
) {
  if (!profileImage) return "";
  let filename = profileImage;
  if (isThumbnail) {
    const lastDotIndex = profileImage.lastIndexOf(".");
    if (lastDotIndex !== -1) {
      const name = profileImage.substring(0, lastDotIndex);
      const ext = profileImage.substring(lastDotIndex);
      filename = `${name}_t${ext}`;
    }
  }
  return `${import.meta.env.VITE_S3_PUBLIC_URL || ""}/${filename}`;
}
