import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "rental-home-wishlist";

export function useWishlist() {
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      /* ignore */
    }
  }, [wishlistIds]);

  const toggleWishlist = useCallback((id: string) => {
    setWishlistIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }, []);

  return { wishlistIds, toggleWishlist };
}
