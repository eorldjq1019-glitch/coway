import { Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { PRODUCT_FORM_TEXT } from "@/lib/productFormText";

interface Props {
  productId: string;
  hasImage: boolean;
  onMatched: (imageKey: string) => void;
}

export function ProductAutoMatchButton({ productId, hasImage, onMatched }: Props) {
  const autoMatchMutation = trpc.products.autoMatchImages.useMutation({
    onSuccess: (res) => {
      toast.success(PRODUCT_FORM_TEXT.autoMatchResult(res.matched.length, res.ambiguous.length, res.unmatched.length));
      if (res.matched.length > 0) {
        const myMatch = res.matched.find((m) => m.productId === productId);
        if (myMatch && !hasImage) onMatched(myMatch.imageKey);
      }
    },
    onError: (err) => toast.error(err.message || PRODUCT_FORM_TEXT.autoMatchFail),
  });

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={autoMatchMutation.isPending}
      onClick={() => autoMatchMutation.mutate({ apply: false })}
      className="gap-1 text-xs"
    >
      <Wand2 size={13} /> {autoMatchMutation.isPending ? PRODUCT_FORM_TEXT.autoMatchPending : PRODUCT_FORM_TEXT.autoMatchLabel}
    </Button>
  );
}
