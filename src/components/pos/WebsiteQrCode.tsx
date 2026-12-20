import React from 'react';

interface WebsiteQrCodeProps {
  size?: number;
  label?: string;
}

/**
 * Vector QR code pointing to https://www.rimallifestyle.com/
 * Rendered as inline SVG (generated via `qrcode`, ECC Level M, crispEdges)
 * so thermal receipts print razor-sharp offline with zero image load delay.
 */
export default function WebsiteQrCode({
  size = 84,
  label = 'Scan to visit our website',
}: WebsiteQrCodeProps) {
  return (
    <div
      className="flex flex-col items-center justify-center mt-2.5"
      style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
    >
      <div className="bg-white p-1 inline-flex items-center justify-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 33 33"
          width={size}
          height={size}
          shapeRendering="crispEdges"
          role="img"
          aria-label="QR code for https://www.rimallifestyle.com/"
        >
          <path fill="#ffffff" d="M0 0h33v33H0z" />
          <path
            stroke="#000000"
            d="M2 2.5h7m1 0h2m2 0h1m2 0h2m2 0h2m1 0h7M2 3.5h1m5 0h1m1 0h1m3 0h1m1 0h2m1 0h2m3 0h1m5 0h1M2 4.5h1m1 0h3m1 0h1m2 0h1m1 0h1m1 0h3m6 0h1m1 0h3m1 0h1M2 5.5h1m1 0h3m1 0h1m1 0h1m7 0h2m2 0h1m1 0h1m1 0h3m1 0h1M2 6.5h1m1 0h3m1 0h1m4 0h1m1 0h1m4 0h2m2 0h1m1 0h3m1 0h1M2 7.5h1m5 0h1m3 0h3m1 0h1m4 0h2m1 0h1m5 0h1M2 8.5h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7M10 9.5h2m1 0h1m1 0h2m2 0h2M2 10.5h1m1 0h2m1 0h3m1 0h2m2 0h2m1 0h4m2 0h1m2 0h1m1 0h2M3 11.5h2m5 0h2m2 0h1m2 0h6m1 0h3m3 0h1M3 12.5h1m1 0h2m1 0h3m3 0h1m1 0h2m1 0h2m1 0h1m2 0h2m1 0h2M2 13.5h1m1 0h2m1 0h1m1 0h1m3 0h1m1 0h3m4 0h1m2 0h2m3 0h1M3 14.5h1m1 0h4m1 0h1m1 0h1m5 0h2m7 0h2M4 15.5h1m1 0h1m2 0h1m5 0h1m3 0h1m1 0h1m2 0h2m2 0h3M2 16.5h1m3 0h1m1 0h2m1 0h1m1 0h2m1 0h1m3 0h3m2 0h2m1 0h3M3 17.5h1m2 0h2m1 0h5m1 0h1m1 0h1m7 0h2m2 0h1M2 18.5h1m2 0h1m2 0h1m2 0h1m9 0h3m2 0h2m1 0h1M4 19.5h1m1 0h1m4 0h1m1 0h3m3 0h1m2 0h1m2 0h1m1 0h3M2 20.5h1m2 0h1m1 0h2m1 0h1m1 0h2m5 0h1m4 0h2m2 0h1M4 21.5h1m1 0h1m4 0h1m1 0h2m2 0h3m3 0h1m4 0h1M3 22.5h1m1 0h2m1 0h3m1 0h1m2 0h1m1 0h4m1 0h7M10 23.5h2m2 0h4m2 0h1m1 0h1m3 0h5M2 24.5h7m1 0h3m1 0h2m2 0h1m2 0h2m1 0h1m1 0h2m1 0h1M2 25.5h1m5 0h1m1 0h1m3 0h1m2 0h1m2 0h1m1 0h1m3 0h2m1 0h1M2 26.5h1m1 0h3m1 0h1m2 0h1m2 0h1m1 0h1m2 0h1m2 0h5m1 0h1m1 0h1M2 27.5h1m1 0h3m1 0h1m1 0h1m2 0h1m2 0h2m4 0h2m2 0h2m1 0h1M2 28.5h1m1 0h3m1 0h1m1 0h1m3 0h3m2 0h2m1 0h1m2 0h1m2 0h1m1 0h1M2 29.5h1m5 0h1m2 0h2m1 0h1m1 0h3m3 0h2m1 0h1m1 0h1m1 0h1M2 30.5h7m1 0h1m1 0h3m1 0h2m2 0h4m3 0h1m1 0h1"
          />
        </svg>
      </div>
      <p className="text-[9px] font-medium text-black leading-tight mt-0.5">{label}</p>
      <p className="text-[9px] font-normal text-black leading-tight">www.rimallifestyle.com</p>
    </div>
  );
}
