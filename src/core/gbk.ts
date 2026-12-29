// GBK decoder for the QuickJS side. nsh's TextDecoder covers UTF-8/UTF-16;
// the Sina and Tencent quote endpoints still return GBK bytes.
import { GBK_TABLE } from './gbk-table';

const REPLACEMENT = '\ufffd';

/** Decode GBK (CP936) bytes to a JavaScript string. ASCII and the euro sign are single-byte. */
export function decodeGBK(bytes: Uint8Array | ArrayBuffer): string {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const out: string[] = [];
  for (let i = 0; i < data.length; i++) {
    const lead = data[i];
    if (lead < 0x80) {
      out.push(String.fromCharCode(lead));
      continue;
    }
    if (lead === 0x80) {
      out.push('\u20ac');
      continue;
    }
    if (lead < 0x81 || lead > 0xfe || i + 1 >= data.length) {
      out.push(REPLACEMENT);
      continue;
    }
    const trail = data[i + 1];
    if ((trail >= 0x40 && trail <= 0x7e) || (trail >= 0x80 && trail <= 0xfe)) {
      const index = (lead - 0x81) * 190 + (trail < 0x7f ? trail - 0x40 : trail - 0x41);
      out.push(GBK_TABLE[index] || REPLACEMENT);
      i++;
    } else {
      out.push(REPLACEMENT);
    }
  }
  return out.join('');
}
