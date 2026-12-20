import React from 'react';

interface WebsiteQrCodeProps {
  size?: number;
  label?: string;
}

// Pre-generated 264x264 crisp monochrome PNG QR code for https://www.rimallifestyle.com/
// (ECC Level M, margin 2, scale 8). Embedded as a data URI so thermal printers,
// PDF export, and screen preview always render it instantly and reliably.
const WEBSITE_QR_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQgAAAEICAYAAACj9mr/AAAAAklEQVR4AewaftIAAAbySURBVO3BwZFY0Y0EwWrE+O9yLw1Y4KAXP4aiKjP9A0n6fwyStBgkaTFI0mKQpMUgSYtBkhaDJC0GSVoMkrQYJGkxSNJikKTFIEmLQZIWgyQtfniUhH9ZWy5JeNGWF0m4tOVFEl605UUSXrTlkoR/WVteDJK0GCRpMUjSYpCkxSBJi0GSFoMkLX74WFv+Zkn4Ulv+Zkl40ZZLEl605Te15W+WhC8NkrQYJGkxSNJikKTFIEmLQZIWgyQtfvhlSfhSW77UlksSLm25JOHSlksSflNb/mVJ+FJbftMgSYtBkhaDJC0GSVoMkrQYJGkxSNLiBz1JwqUtL9ryoi1fSsKLtrxIwqUt+s8NkrQYJGkxSNJikKTFIEmLQZIWgyQtftCTtnwpCZe2XJJwacuLtrxIwou26DuDJC0GSVoMkrQYJGkxSNJikKTFIEmLH35ZW/6XJeFFEi5tuSTh0pYvteWShEsSLm35Ulv+ZYMkLQZJWgyStBgkaTFI0mKQpMUgSYsfPpaEf1kSLm150ZZLEn5TEi5tuSTh0pZLEr6UhP9lgyQtBklaDJK0GCRpMUjSYpCkxSBJi/QP9B9Lwou2XJJwacslCS/a8iIJL9qi3zNI0mKQpMUgSYtBkhaDJC0GSVoMkrT44VESLm25JOFFWy5J+FJbLkm4JOHSlr9ZEr6UhEtbXiTh0pYXSbi05ZKEF215MUjSYpCkxSBJi0GSFoMkLQZJWgyStEj/4ENJeNGWv1kSXrTlRRIubXmRhP9mbbkk4Utt+VISLm15MUjSYpCkxSBJi0GSFoMkLQZJWgyStPjhl7XlkoQXbbkk4Utt+Zsl4UVbLkl40ZZLEl605ZKELyXhRVu+NEjSYpCkxSBJi0GSFoMkLQZJWgyStPjhURIubbkk4UVbLkm4tOWShEtbvpSES1suSfhNbdGuLS+ScGnLi0GSFoMkLQZJWgyStBgkaTFI0mKQpEX6Bx9KwqUtlyT8prZcknBpyyUJl7b8zZLwoi3/siS8aMtvGiRpMUjSYpCkxSBJi0GSFoMkLQZJWqR/8IuScGnLJQmXtrxIwqUtf7MkXNrypSRc2nJJwqUtL5Lwoi0vkvCltrwYJGkxSNJikKTFIEmLQZIWgyQtBkla/PAoCZe2XNrym5LwpSRc2nJJwou2XJJwacuLtlyS8CIJl7Zc2nJJwiUJl7b8NxskaTFI0mKQpMUgSYtBkhaDJC0GSVqkf/ChJFza8iIJL9pyScLfrC2XJFzacknCpS3/siS8aMuLJFza8qVBkhaDJC0GSVoMkrQYJGkxSNJikKRF+gcPknBpy4skXNryIgmXtrxIwqUt2iXhS215kYQXbbkk4dKWLw2StBgkaTFI0mKQpMUgSYtBkhaDJC1+eNSWF0m4tOWShEtbLm35myXhS235UhIubbm05ZKES1teJOHSlksSLkn4mw2StBgkaTFI0mKQpMUgSYtBkhaDJC1+eJSES1subbkk4dKWSxJetOWShEtbLkl40Zb/ZW15kYQvteWShEtbftMgSYtBkhaDJC0GSVoMkrQYJGkxSNLih0dteZGES1suSbi05UttuSTh0pZLEi5JuLTlRRL+myXh0hbtBklaDJK0GCRpMUjSYpCkxSBJi0GSFj98LAmXtlyS8KUkfKktlyRc2vIiCZe2/KYkXNpyScKLJGg3SNJikKTFIEmLQZIWgyQtBklaDJK0SP9A/7EkvGjLiyT8pra8SMKlLZckXNrypST8zdryYpCkxSBJi0GSFoMkLQZJWgyStBgkafHDoyT8y9rypSRc2vKltrxIwqUtl7ZckvClJFza8qW2XJJwacuXBklaDJK0GCRpMUjSYpCkxSBJi0GSFj98rC1/syR8qS2/qS0vknBpy4skXNpyScKLtmg3SNJikKTFIEmLQZIWgyQtBklaDJK0+OGXJeFLbflSWy5JuLTlNyXh0pYXSbi05UtJ+E1tuSTh0pZLEi5teTFI0mKQpMUgSYtBkhaDJC0GSVoMkrT4QU+ScGnLiyRc2vKlJFzacmnL36wtL5JwScKlLZckXNrypUGSFoMkLQZJWgyStBgkaTFI0mKQpMUP+qu15ZKEL7XlRRJetOVFW14k4dKWF0m4tOWShEtbXgyStBgkaTFI0mKQpMUgSYtBkhaDJC1++GVt+W/WlksSXrTlRVsuSbgk4UVbflMSLm35UhIubbkk4dKWLw2StBgkaTFI0mKQpMUgSYtBkhaDJC1++FgS/mVJuLTlkoRLEv5mbXmRhL9ZW/6XDZK0GCRpMUjSYpCkxSBJi0GSFoMkLdI/kKT/xyBJi0GSFoMkLQZJWgyStBgkaTFI0mKQpMUgSYtBkhaDJC0GSVoMkrQYJGkxSNLi/wACJF0NtZCTRAAAAABJRU5ErkJggg==';

export default function WebsiteQrCode({
  size = 92,
  label = 'Scan to visit our website',
}: WebsiteQrCodeProps) {
  return (
    <div
      className="flex flex-col items-center justify-center mt-3 pt-2 border-t border-black/15"
      style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
    >
      {label && (
        <p className="text-[9.5px] font-medium text-black leading-tight mb-1">
          {label}
        </p>
      )}
      <div
        className="inline-flex items-center justify-center p-1"
        style={{ backgroundColor: '#ffffff' }}
      >
        <img
          src={WEBSITE_QR_DATA_URL}
          alt="QR code for https://www.rimallifestyle.com/"
          width={size}
          height={size}
          style={{
            width: `${size}px`,
            height: `${size}px`,
            display: 'block',
            imageRendering: 'pixelated',
          }}
        />
      </div>
      <p className="text-[10px] font-bold text-black tracking-wide leading-tight mt-1">
        www.rimallifestyle.com
      </p>
    </div>
  );
}
