/**
 * Share Channel Picker (P23.1).
 *
 * Tags the outbound URL with the chosen channel via `withChannel()` and
 * hands off to the platform's native share intent when available.
 */
import { Copy, Mail, MessageCircle, QrCode, Send, Share2 } from "lucide-react";
import { toast } from "sonner";
import { AppButton } from "@/components/app/ui";
import { withChannel, type ShareChannel } from "@/integrations/referrals";

interface Props {
  url: string;
  message?: string;
  onShared?: (channel: ShareChannel) => void;
}

export function ShareChannelPicker({ url, message, onShared }: Props) {
  const text = message ?? "Learn with me on Anusandhan.";

  const share = async (channel: ShareChannel) => {
    const tagged = withChannel(url, channel);
    onShared?.(channel);
    switch (channel) {
      case "whatsapp":
        window.open(
          `https://wa.me/?text=${encodeURIComponent(`${text} ${tagged}`)}`,
          "_blank",
          "noopener",
        );
        return;
      case "telegram":
        window.open(
          `https://t.me/share/url?url=${encodeURIComponent(tagged)}&text=${encodeURIComponent(text)}`,
          "_blank",
          "noopener",
        );
        return;
      case "email":
        window.location.href = `mailto:?subject=${encodeURIComponent("Learn with me on Anusandhan")}&body=${encodeURIComponent(`${text}\n\n${tagged}`)}`;
        return;
      case "sms":
        window.location.href = `sms:?&body=${encodeURIComponent(`${text} ${tagged}`)}`;
        return;
      case "copy":
        await (navigator as Navigator).clipboard.writeText(tagged);
        toast.success("Link copied");
        return;
      case "other":
        if (typeof navigator !== "undefined" && "share" in navigator) {
          try {
            await (navigator as Navigator & { share: (d: ShareData) => Promise<void> }).share({
              title: "Anusandhan",
              text,
              url: tagged,
            });
          } catch {
            /* user cancelled */
          }
        } else {
          await (navigator as Navigator).clipboard.writeText(tagged);
          toast.success("Link copied");
        }
        return;
      default:
        return;
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <AppButton variant="outline" size="sm" onClick={() => share("whatsapp")}>
        <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> WhatsApp
      </AppButton>
      <AppButton variant="outline" size="sm" onClick={() => share("telegram")}>
        <Send className="mr-1.5 h-3.5 w-3.5" /> Telegram
      </AppButton>
      <AppButton variant="outline" size="sm" onClick={() => share("email")}>
        <Mail className="mr-1.5 h-3.5 w-3.5" /> Email
      </AppButton>
      <AppButton variant="outline" size="sm" onClick={() => share("sms")}>
        <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> SMS
      </AppButton>
      <AppButton variant="outline" size="sm" onClick={() => share("copy")}>
        <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy link
      </AppButton>
      <AppButton variant="outline" size="sm" onClick={() => share("other")}>
        <Share2 className="mr-1.5 h-3.5 w-3.5" /> More
      </AppButton>
      <AppButton variant="ghost" size="sm" disabled>
        <QrCode className="mr-1.5 h-3.5 w-3.5" /> QR (from Invite)
      </AppButton>
    </div>
  );
}
