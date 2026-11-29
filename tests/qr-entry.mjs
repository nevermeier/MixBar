// Einstiegspunkt für das gebündelte QR-Modul (npm run build:qr).
import qrcode from 'qrcode-generator';

/** QR-Code als SVG-String (Fehlerkorrektur M, ohne Netz erzeugt). */
export function qrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}
