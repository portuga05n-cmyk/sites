import QRCode from "qrcode";
import crypto from "crypto";

// CRC16-CCITT for Pix BR Code
function crc16(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    }
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function field(id: string, value: string) {
  return id + String(value.length).padStart(2, "0") + value;
}

export function generatePixPayload(opts: {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  amountCents: number;
  txId: string;
}): string {
  const amount = (opts.amountCents / 100).toFixed(2);
  const merchantAccount = field("00", "BR.GOV.BCB.PIX") + field("01", opts.pixKey);
  let payload = "";
  payload += field("00", "01"); // payload format
  payload += field("26", merchantAccount); // merchant account info
  payload += field("52", "0000"); // MCC
  payload += field("53", "986"); // currency BRL
  payload += field("54", amount);
  payload += field("58", "BR");
  payload += field("59", opts.merchantName.slice(0, 25));
  payload += field("60", opts.merchantCity.slice(0, 15));
  payload += field("62", field("05", opts.txId.slice(0, 25)));
  payload += "6304";
  payload += crc16(payload);
  return payload;
}

export async function generatePixQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, { width: 320, margin: 2, color: { dark: "#000000", light: "#ffffff" } });
}

export function generateTxId(orderId: string) {
  const suffix = orderId.replace(/-/g, "").slice(0, 12).toUpperCase();
  return `SS${suffix}`;
}

export function generateAccessToken() {
  return crypto.randomBytes(16).toString("hex");
}

export function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
