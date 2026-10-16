import React, { useState } from "react";
import { Play } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { bannersByKind } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";
import {
  extractYouTubeId,
  resolveHomeVideoUrl,
} from "@shared/homeVideo";

export function HomeVideoSection() {
  const { data: allBanners } = trpc.store.banners.useQuery();
  const { data: publicConfigs } = trpc.systemConfigs.public.useQuery(undefined, {
    staleTime: 300000,
  });

  const videos = bannersByKind(allBanners || [], "video");
  const banner = videos[0] as
    | { title?: string; subtitle?: string; imageUrl?: string; videoUrl?: string }
    | undefined;

  const videoUrl = resolveHomeVideoUrl(publicConfigs, videos);
  const ytId = extractYouTubeId(videoUrl);

  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  const title = banner?.title || STORE_TEXT.videoSectionTitle;
  const subtitle = banner?.subtitle;
  const thumbnailUrl =
    banner?.imageUrl ||
    (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : "");

  return (
    <section className="mb-12">
      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-6">
        {STORE_TEXT.videoSectionTitle}
      </h2>

      <div className="w-full max-w-4xl mx-auto rounded-xl overflow-hidden border border-border bg-card shadow-sm">
        <div className="relative aspect-video w-full bg-black flex items-center justify-center">
          {activeVideoId && ytId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1`}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          ) : (
            <button
              type="button"
              onClick={() => ytId && setActiveVideoId(ytId)}
              className="relative w-full h-full block group cursor-pointer"
              aria-label={title}
            >
              {thumbnailUrl ? (
                <img
                  src={thumbnailUrl}
                  alt={title}
                  className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                />
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center" />
              )}
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </div>
              </div>
            </button>
          )}
        </div>

        {title && (
          <div className="p-4 md:p-6">
            <h3 className="text-base md:text-lg font-bold text-foreground mb-1">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs md:text-sm text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default HomeVideoSection;
