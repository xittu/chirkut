import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, MessageCircle } from 'lucide-react';
import type { AppLanguage, GiftTheme } from '../types/gift';
import { THEME_PALETTES } from '../data/presets';

interface HeartQRCodeProps {
  url: string;
  caption: string;
  subNote: string;
  theme: GiftTheme;
  language: AppLanguage;
}

function isInsideHeart(nx: number, ny: number): boolean {
  const x = nx * 1.24;
  const y = -ny * 1.26 + 0.14;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function pathRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function HeartQRCode({
  url,
  caption,
  subNote,
  theme,
  language,
}: HeartQRCodeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const palette = THEME_PALETTES[theme] || THEME_PALETTES.rose;
  const isBn = language === 'bn';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 640;
    canvas.width = size;
    canvas.height = size;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    try {
      const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
      const qrModules = qr.modules.size;

      const totalGrid = Math.round(qrModules * 1.62);
      const pad = Math.floor((totalGrid - qrModules) / 2);
      const quietMargin = 2;

      const cell = (size * 0.88) / totalGrid;
      const offsetX = (size - totalGrid * cell) / 2;
      const offsetY = (size - totalGrid * cell) / 2 + size * 0.01;

      const isFinderCell = (r: number, c: number) => {
        const inTopLeft = r < 7 && c < 7;
        const inTopRight = r < 7 && c >= qrModules - 7;
        const inBottomLeft = r >= qrModules - 7 && c < 7;
        return inTopLeft || inTopRight || inBottomLeft;
      };

      const pseudoRandom = (r: number, c: number) => {
        const v = Math.sin(r * 127.1 + c * 311.7) * 43758.5453;
        return v - Math.floor(v);
      };

      const drawRoundedModule = (
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        color: string
      ) => {
        ctx.fillStyle = color;
        pathRoundRect(ctx, x, y, w, h, r);
        ctx.fill();
      };

      for (let gx = 0; gx < totalGrid; gx++) {
        for (let gy = 0; gy < totalGrid; gy++) {
          const qrCol = gx - pad;
          const qrRow = gy - pad;

          const inQrCore =
            qrCol >= 0 && qrCol < qrModules && qrRow >= 0 && qrRow < qrModules;
          const inQuietZone =
            qrCol >= -quietMargin &&
            qrCol < qrModules + quietMargin &&
            qrRow >= -quietMargin &&
            qrRow < qrModules + quietMargin;

          const px = offsetX + gx * cell;
          const py = offsetY + gy * cell;

          if (inQrCore) {
            const isDark = qr.modules.get(qrRow, qrCol) === 1;
            if (isDark) {
              const finder = isFinderCell(qrRow, qrCol);
              drawRoundedModule(
                px + cell * 0.04,
                py + cell * 0.04,
                cell * 0.92,
                cell * 0.92,
                finder ? cell * 0.14 : cell * 0.24,
                finder ? palette.accentDarkHex : palette.qrPrimaryHex
              );
            }
          } else if (!inQuietZone) {
            const nx = ((gx + 0.5) / totalGrid) * 2 - 1;
            const ny = ((gy + 0.5) / totalGrid) * 2 - 1;
            if (isInsideHeart(nx, ny)) {
              const distEdge = !isInsideHeart(nx * 1.07, ny * 1.07);
              if (distEdge || pseudoRandom(gy, gx) > 0.36) {
                drawRoundedModule(
                  px + cell * 0.07,
                  py + cell * 0.07,
                  cell * 0.86,
                  cell * 0.86,
                  cell * 0.26,
                  distEdge ? palette.qrPrimaryHex : palette.qrSecondaryHex
                );
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('QR generation failed:', err);
    }
  }, [url, palette]);

  const handleDownloadGiftCard = () => {
    const qrCanvas = canvasRef.current;
    if (!qrCanvas) return;

    const card = document.createElement('canvas');
    card.width = 900;
    card.height = 1080;
    const ctx = card.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = palette.softBgHex;
    ctx.fillRect(0, 0, card.width, card.height);

    ctx.fillStyle = '#ffffff';
    pathRoundRect(ctx, 70, 70, 760, 940, 32);
    ctx.fill();
    ctx.strokeStyle = palette.borderHex;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = palette.accentDarkHex;
    ctx.lineWidth = 5;
    const qx = 150;
    const qy = 140;
    const qs = 600;
    const m = 28;
    const corners = [
      [qx, qy + m, qx, qy, qx + m, qy],
      [qx + qs - m, qy, qx + qs, qy, qx + qs, qy + m],
      [qx, qy + qs - m, qx, qy + qs, qx + m, qy + qs],
      [qx + qs - m, qy + qs, qx + qs, qy + qs, qx + qs, qy + qs - m],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of corners) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    }

    ctx.drawImage(qrCanvas, qx + 20, qy + 20, qs - 40, qs - 40);

    ctx.fillStyle = '#2b1d22';
    ctx.font = '600 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(caption || 'A surprise for you!!', card.width / 2, 825);

    ctx.fillStyle = '#6b4d57';
    ctx.font = '500 26px sans-serif';
    ctx.fillText(subNote || 'Open when alone', card.width / 2, 885);

    ctx.fillStyle = palette.accentHex;
    ctx.font = '500 20px sans-serif';
    ctx.fillText(
      isBn ? 'ফোনের ক্যামেরা দিয়ে স্ক্যান করুন' : 'Scan with your phone camera',
      card.width / 2,
      945
    );

    const link = document.createElement('a');
    link.download = 'chirkut-gift-qr.png';
    link.href = card.toDataURL('image/png');
    link.click();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard blocked
    }
  };

  const whatsappText = encodeURIComponent(
    `${caption || 'A surprise for you!!'}\n${subNote || 'Open when alone'}: ${url}`
  );

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative bg-white p-6 rounded-3xl border shadow-sm w-full max-w-[330px]"
        style={{ borderColor: palette.borderHex }}
      >
        <span
          className="absolute top-4 left-4 w-5 h-5 border-t-2 border-l-2 rounded-tl-sm"
          style={{ borderColor: `${palette.accentHex}88` }}
        />
        <span
          className="absolute top-4 right-4 w-5 h-5 border-t-2 border-r-2 rounded-tr-sm"
          style={{ borderColor: `${palette.accentHex}88` }}
        />
        <span
          className="absolute bottom-20 left-4 w-5 h-5 border-b-2 border-l-2 rounded-bl-sm"
          style={{ borderColor: `${palette.accentHex}88` }}
        />
        <span
          className="absolute bottom-20 right-4 w-5 h-5 border-b-2 border-r-2 rounded-br-sm"
          style={{ borderColor: `${palette.accentHex}88` }}
        />

        <canvas
          ref={canvasRef}
          aria-label="Scannable heart-shaped QR code for your gift"
          className="w-full h-auto aspect-square rounded-xl block"
        />
        <div className="mt-4 text-center">
          <p className="font-display text-lg font-semibold text-[#2b1d22]">
            {caption || 'Happy birthday!!'}
          </p>
          <p className="text-xs text-[#6b4d57] mt-0.5">{subNote || 'Open when alone'}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 w-full">
        <button
          type="button"
          onClick={handleDownloadGiftCard}
          style={{ backgroundColor: palette.accentHex }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          {isBn ? 'কার্ড সেভ করুন' : 'Save QR Card'}
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#e8cfd6] text-[#2b1d22] text-xs sm:text-sm font-medium hover:bg-[#fdf2f5] transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
        >
          {copiedLink ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
          {copiedLink ? (isBn ? 'কপি হয়েছে' : 'Copied Link') : isBn ? 'লিংক কপি' : 'Copy Link'}
        </button>
      </div>

      <a
        href={`https://wa.me/?text=${whatsappText}`}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#eef7f0] border border-[#cde5d3] text-[#1f5d32] text-xs sm:text-sm font-medium hover:bg-[#e1f1e5] transition-colors min-h-[44px]"
      >
        <MessageCircle className="w-4 h-4" />
        {isBn ? 'WhatsApp-এ পাঠান' : 'Send on WhatsApp'}
      </a>
    </div>
  );
}
