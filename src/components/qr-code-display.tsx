"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function QrCodeDisplay({
  url,
  label,
  size = 180,
  downloadName = "restaurant-qr.png",
}: {
  url: string;
  label?: string;
  size?: number;
  downloadName?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      width: size * 2,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((generated) => {
        if (active) setDataUrl(generated);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [url, size]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dataUrl}
            alt={label ? `QR code for ${label}` : "QR code"}
            width={size}
            height={size}
            className="rounded-lg"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="animate-pulse rounded-lg bg-slate-100"
          />
        )}
      </div>
      {label ? (
        <span className="text-xs font-medium text-slate-600">{label}</span>
      ) : null}
      {dataUrl ? (
        <a href={dataUrl} download={downloadName}>
          <Button type="button" variant="outline" size="sm">
            <Download className="h-3.5 w-3.5" />
            Download PNG
          </Button>
        </a>
      ) : null}
    </div>
  );
}
