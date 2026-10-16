import React, { useState } from "react";
import { Video, RotateCcw, Save, ExternalLink } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { STORE_SITE_ADMIN_TEXTS } from "@/lib/storeSiteAdminTexts";
import { extractYouTubeId } from "@shared/homeVideo";
import { toast } from "sonner";

export function AdminHomeVideoPanel() {
  const [urlInput, setUrlInput] = useState("");
  const [formatError, setFormatError] = useState<string | null>(null);

  const videoQuery = trpc.homeVideo.get.useQuery();

  const saveMutation = trpc.homeVideo.save.useMutation({
    onSuccess: (data) => {
      toast.success(STORE_SITE_ADMIN_TEXTS.savedSuccess);
      setUrlInput("");
      setFormatError(null);
      videoQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || STORE_SITE_ADMIN_TEXTS.actionFailed);
    },
  });

  const resetMutation = trpc.homeVideo.reset.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_ADMIN_TEXTS.homeVideoResetSuccess);
      setUrlInput("");
      setFormatError(null);
      videoQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || STORE_SITE_ADMIN_TEXTS.actionFailed);
    },
  });

  const isPending = saveMutation.isPending || resetMutation.isPending;

  const currentDisplayUrl =
    videoQuery.data?.currentUrl || videoQuery.data?.defaultUrl || "";
  const previewInputId = extractYouTubeId(urlInput);
  const currentVideoId = extractYouTubeId(currentDisplayUrl);
  const effectivePreviewId = previewInputId || currentVideoId;

  const handleInputChange = (val: string) => {
    setUrlInput(val);
    if (!val.trim()) {
      setFormatError(null);
      return;
    }
    if (!extractYouTubeId(val)) {
      setFormatError(STORE_SITE_ADMIN_TEXTS.homeVideoInvalidFormat);
    } else {
      setFormatError(null);
    }
  };

  const handleSave = () => {
    if (!urlInput.trim()) {
      setFormatError(STORE_SITE_ADMIN_TEXTS.homeVideoInvalidFormat);
      return;
    }
    const ytId = extractYouTubeId(urlInput);
    if (!ytId) {
      setFormatError(STORE_SITE_ADMIN_TEXTS.homeVideoInvalidFormat);
      return;
    }
    saveMutation.mutate({ youtubeUrl: urlInput });
  };

  const handleReset = () => {
    resetMutation.mutate();
  };

  return (
    <section className="bg-card border border-border rounded-xl p-5 md:p-6 mb-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4 border-b border-border pb-3">
        <Video className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-bold text-foreground">
          {STORE_SITE_ADMIN_TEXTS.homeVideoTitle}
        </h3>
      </div>

      <div className="space-y-4">
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-1">
            {STORE_SITE_ADMIN_TEXTS.homeVideoCurrentUrl}
          </span>
          <div className="flex items-center gap-2 text-sm text-foreground bg-muted/50 p-2.5 rounded-lg border border-border break-all">
            <span>{currentDisplayUrl || STORE_SITE_ADMIN_TEXTS.homeVideoCurrentNone}</span>
            {currentDisplayUrl && (
              <a
                href={currentDisplayUrl}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1 shrink-0 ml-auto"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {effectivePreviewId && (
          <div>
            <span className="text-xs font-semibold text-muted-foreground block mb-1">
              {STORE_SITE_ADMIN_TEXTS.homeVideoPreview}
            </span>
            <div className="relative aspect-video max-w-sm rounded-lg overflow-hidden border border-border bg-black">
              <img
                src={`https://i.ytimg.com/vi/${effectivePreviewId}/hqdefault.jpg`}
                alt={STORE_SITE_ADMIN_TEXTS.homeVideoPreview}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-muted-foreground block mb-1">
            {STORE_SITE_ADMIN_TEXTS.homeVideoInputLabel}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={
                videoQuery.data?.defaultUrl ||
                STORE_SITE_ADMIN_TEXTS.homeVideoPlaceholder
              }
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
              disabled={isPending}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={isPending || Boolean(formatError) || !urlInput.trim()}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {STORE_SITE_ADMIN_TEXTS.homeVideoSaveBtn}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isPending}
                className="px-4 py-2 text-sm font-semibold rounded-lg border border-border bg-background hover:bg-muted text-foreground disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {STORE_SITE_ADMIN_TEXTS.homeVideoResetBtn}
              </button>
            </div>
          </div>
          {formatError && (
            <p className="text-xs text-destructive mt-1.5">{formatError}</p>
          )}
        </div>
      </div>
    </section>
  );
}

export default AdminHomeVideoPanel;
