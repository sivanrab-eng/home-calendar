import { QRCodeSVG } from "qrcode.react";

import { cn } from "@/lib/utils";

// A phone camera only reads a code that stays dark on a light field, so the two
// module colors below are fixed instead of following the site theme.
const QR_LIGHT_SURFACE = "#FFFFFF";
const QR_DARK_MODULES = "#1F2937";

interface InvitationQRProps {
  url: string;
  size?: number;
  className?: string;
}

export function InvitationQR({ url, size = 176, className }: InvitationQRProps) {
  return (
    <figure
      className={cn(
        "w-fit rounded-2xl border bg-qr-surface p-4 shadow-sm",
        className,
      )}
    >
      <QRCodeSVG
        value={url}
        size={size}
        level="M"
        marginSize={1}
        bgColor={QR_LIGHT_SURFACE}
        fgColor={QR_DARK_MODULES}
        title="קוד QR לפתיחת ההזמנה בלוח המשותף"
      />
      <figcaption
        dir="ltr"
        className="mt-3 break-all text-center text-[11px] leading-4 text-muted-foreground"
        style={{ maxWidth: size }}
      >
        {url}
      </figcaption>
    </figure>
  );
}
