import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { VoucherCard } from '../../components/VoucherCard';
import { Config } from '../../constants/Config';
import { NetworkLogosBase64 } from '../../constants/NetworkLogos';
import { useAlertStore } from '../../store/useAlertStore';
import { useThemeStore } from '../../store/useThemeStore';
import { runWithoutAppLock } from '../../utils/appLockGuard';

type PrintStyleId = 'small' | 'a4' | 'mobile' | 'bluetooth' | 'alternative';

type PinData = {
  network: string;
  amount: string;
  pin: string;
  serial: string;
  load_pin: string;
  care_line: string;
  date: string;
  raw_date: string;
  business_name: string;
  ref: string;
  transref: string;
  details: string;
};

const PRINT_STYLES: {
  id: PrintStyleId;
  name: string;
  desc: string;
  icon: string;
  isDefault?: boolean;
}[] = [
  {
    id: 'small',
    name: 'Small Paper',
    desc: 'Portrait (1 per row)',
    icon: 'receipt-outline',
    isDefault: true,
  },
  {
    id: 'a4',
    name: 'Standard A4',
    desc: 'Landscape for big printer for A4 paper',
    icon: 'document-text-outline',
  },
  {
    id: 'mobile',
    name: 'Mobile Printer',
    desc: 'Mobile Format (1 per row)',
    icon: 'phone-portrait-outline',
  },
  {
    id: 'bluetooth',
    name: 'Bluetooth',
    desc: 'Bluetooth printer',
    icon: 'bluetooth-outline',
  },
  {
    id: 'alternative',
    name: 'Alternative',
    desc: 'Open another designed print page',
    icon: 'open-outline',
  },
];

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatAmount = (amount: string | number): string => {
  const str = String(amount ?? '').trim();
  if (!str) return '₦0';
  if (str.startsWith('₦')) return str;
  const num = Number(str.replace(/,/g, ''));
  return Number.isFinite(num) ? `₦${num}` : str;
};

const formatDateGb = (raw: unknown): string => {
  const str = String(raw ?? '').trim();
  if (!str) {
    return new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  }
  const normalized = str.includes(' ') && !str.includes('T') ? str.replace(' ', 'T') : str;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return str;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

const formatPIN = (network: string, pin: string): string => {
  if (!pin) return '';
  const cleanPin = String(pin).replace(/\D/g, '');
  if (!cleanPin) return String(pin);

  const lower = String(network || '').toLowerCase();
  let pattern = [4, 4, 4, 4];
  if (lower.includes('mtn')) {
    pattern = [4, 4, 4, 5];
  } else if (lower.includes('airtel')) {
    pattern = [4, 4, 4, 4];
  } else if (lower.includes('glo') || lower.includes('9mobile') || lower.includes('t2')) {
    pattern = [3, 4, 4, 4];
  }

  const parts: string[] = [];
  let index = 0;
  for (let i = 0; i < pattern.length && index < cleanPin.length; i++) {
    parts.push(cleanPin.slice(index, index + pattern[i]));
    index += pattern[i];
  }
  if (index < cleanPin.length) {
    parts.push(cleanPin.slice(index));
  }
  return parts.filter(Boolean).join('-');
};

const formatA4Token = (pin: string): string => {
  const token = String(pin || '');
  if (!token || token.length <= 12) return token;
  return [
    token.slice(0, 4),
    token.slice(4, 8),
    token.slice(8, 12),
    token.slice(12),
  ]
    .filter(Boolean)
    .join('-');
};

const getA4Details = (p: PinData): string => {
  if (p.details && p.details.trim()) {
    return p.details.trim().replace(/\d{6,}/g, (match) => `${match.slice(0, 3)}..`);
  }
  return `Dial ${p.load_pin} | Care Line: ${p.care_line}`;
};

const getBluetoothDetails = (p: PinData): string => {
  if (p.details && p.details.trim()) {
    return p.details.trim();
  }
  return `Dial *311*PIN# | Care Line: ${p.care_line}`;
};

const chunk = <T,>(items: T[], size: number): T[][] => {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
};

const getBase64Logo = (network: string): string => {
  const lowerNet = String(network || '').toLowerCase();
  const netId = Object.keys(NetworkLogosBase64).find((k) => lowerNet.includes(k)) || '';
  return NetworkLogosBase64[netId] || '';
};

const computeBluetoothScale = (pins: PinData[], isIOS: boolean): number => {
  const MM_TO_PX = 3.7795275591;
  const printableWidthMm = isIOS ? 162 : 194;
  const cardHeightMm = isIOS ? 78 : 88;
  const borderPx = isIOS ? 12 : 14;
  const padXMm = 4.5;
  const padYMm = 2.5;

  const innerWidthPx = printableWidthMm * MM_TO_PX - 2 * borderPx - 2 * padXMm * MM_TO_PX;
  const innerHeightPx = cardHeightMm * MM_TO_PX - 2 * borderPx - 2 * padYMm * MM_TO_PX;

  const fitsAll = (s: number): boolean => {
    const headerH = 26 * s * 1.12;
    const bodyTextH = (26 + 33 + 26 + 26) * s * 1.2;
    const bodyH = Math.max(82 * s, bodyTextH);
    const footerH = Math.max(21 * s * 1.15, 23 * s * 1.15);
    if (headerH + bodyH + footerH + 4 > innerHeightPx) {
      return false;
    }

    const logoSize = 82 * s;
    const bodyGap = Math.max(8, 10 * s);

    for (const p of pins) {
      const biz = p.business_name.toUpperCase();
      const bizW = biz.length * (26 * s * 0.64 + 0.4);
      if (bizW > innerWidthPx) return false;

      const refText = `REF: ${p.ref}`;
      const formattedPin = formatPIN(p.network, p.pin);
      const dateText = p.raw_date || p.date;

      const refW = refText.length * (26 * s * 0.60);
      const pinW = 5 * (26 * s * 0.62) + formattedPin.length * (33 * s * 0.62 + 0.3);
      const snW = 5 * (26 * s * 0.62) + p.serial.length * (26 * s * 0.56);
      const dateW = 6 * (26 * s * 0.62) + dateText.length * (26 * s * 0.56);

      const leftMaxW = Math.max(refW, pinW, snW, dateW);
      if (leftMaxW + bodyGap + logoSize > innerWidthPx) return false;

      const dialText = getBluetoothDetails(p);
      const amtText = formatAmount(p.amount);
      const footerW =
        20 * s +
        8 * s +
        dialText.length * (21 * s * 0.58) +
        8 * s +
        Math.max(60 * s, amtText.length * (23 * s * 0.62));
      if (footerW > innerWidthPx) return false;
    }

    return true;
  };

  let low = 0.4;
  let high = 1.35;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (fitsAll(mid)) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const safety = isIOS ? 0.94 : 0.98;
  return Number((low * safety).toFixed(4));
};

export default function PrintPinScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { getColors, primary, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [loading, setLoading] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);
  const [pins, setPins] = useState<PinData[]>([]);
  const [selectedStyle, setSelectedStyle] = useState<PrintStyleId>('small');
  const [showStyleModal, setShowStyleModal] = useState(false);
  const [printActionType, setPrintActionType] = useState<'print' | 'share'>('print');

  useEffect(() => {
    const initialize = async () => {
      setIsInitializing(true);
      await fetchPins();
      setIsInitializing(false);
    };
    initialize();
  }, [params.id]);

  const fetchPins = async () => {
    setLoading(true);
    try {
      const endpoint = params.id ? `/pins/${params.id}` : '/get-pins';
      const res = await apiClient.get(endpoint);
      const data = res.data?.data || res.data || [];
      const pinArray = Array.isArray(data) ? data : [data];

      setPins(
        pinArray.map((p: any) => {
          const pinVal = String(p.pin || p.token || '');
          const rawLoadPin = p.load_pin ? String(p.load_pin) : '';
          const loadPin = rawLoadPin
            ? rawLoadPin.replace(/PIN/g, pinVal)
            : `*311*${pinVal}#`;
          const rawDate = String(p.sold_at || p.raw_date || '');

          return {
            network: String(p.network || 'MTN'),
            amount: String(p.pinsize ?? p.amount ?? '100'),
            pin: pinVal,
            serial: String(p.serial || p.sn || ''),
            load_pin: loadPin,
            care_line: String(p.check_balance || p.care_line || '300'),
            raw_date: rawDate,
            date: formatDateGb(rawDate || p.date),
            business_name: String(
              p.name || p.business_name || p.businessName || p.business_Name || Config.APP_NAME,
            ),
            ref: String(p.id || p.ref || p.transref || '1'),
            transref: String(p.transref || p.trans_ref || p.reference || p.ref || p.id || ''),
            details: p.details ? String(p.details) : '',
          };
        }),
      );
    } catch {
      setPins([]);
      showAlert({ title: 'Error', message: 'Failed to load PINs.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const getNetworkLogo = (network: string) => {
    const lower = network.toLowerCase();
    if (lower.includes('mtn')) return require('../../assets/images/networks/mtn.png');
    if (lower.includes('glo')) return require('../../assets/images/networks/glo.png');
    if (lower.includes('airtel')) return require('../../assets/images/networks/airtel.png');
    if (lower.includes('9mobile')) return require('../../assets/images/networks/9mobile.png');
    return null;
  };

  const generateHtml = (style: Exclude<PrintStyleId, 'alternative'>): string => {
    const isIOS = Platform.OS === 'ios';

    // ─── Method 1: Small Paper (Default) ────────────────────────────────────
    if (style === 'small') {
      const rowsHtml = pins
        .map((p) => {
          const logoUrl = getBase64Logo(p.network);
          const logoHtml = logoUrl
            ? `<img class="pin-a4-logo" src="${logoUrl}" />`
            : `<span class="pin-a4-logo"></span>`;
          return `
            <tr>
              <td>
                <center><b>${escapeHtml(p.business_name)}</b></center>
                <br><br>
                ${logoHtml}
                <div class="pin-small-content">
                  <span><b>REF:</b></span>&nbsp;&nbsp;<span><b>${escapeHtml(p.ref)}</b></span><br>
                  <span><b>PIN:</b></span>&nbsp;&nbsp;<span style="font-size:11px"><b>${escapeHtml(formatA4Token(p.pin))}</b></span><br>
                  <span><b>S/N:</b></span>&nbsp;&nbsp;<span>${escapeHtml(p.serial)}</span><br>
                  <span><b>Date:</b></span>&nbsp;&nbsp;<span>${escapeHtml(p.date)}</span><br>
                </div>
                <div class="pin-a4-bottom">
                  <span class="pin-a4-amount"><b>${escapeHtml(formatAmount(p.amount))}</b></span>
                  <center><span style="font-size:7px"><b>${escapeHtml(getA4Details(p))}</b></span></center>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');

      return `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
            <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
            <style>
              @page { margin: 2mm; size: portrait; }
              body { background: #FFFFFF; color: #000000; margin: 0; padding: 6px; font-family: Arial, Helvetica, sans-serif; -webkit-text-size-adjust: 100%; }
              a { color: #000000 !important; text-decoration: none !important; }
              .pin-small-table, .pin-small-table tr, .pin-small-table td { border: 1px dashed #000000; padding: 0; vertical-align: top; border-collapse: collapse; }
              .pin-small-table { width: auto; min-width: 280px; margin: 0 auto; background: #FFFFFF; color: #000000; }
              .pin-small-table td { font-family: Arial, Helvetica, sans-serif; font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: 5px; }
              .pin-a4-logo { float: right; width: 35px; height: 35px; object-fit: contain; }
              .pin-small-content { padding-left: 10px; padding-right: 40px; margin-top: -19px; }
              .pin-a4-bottom { clear: both; margin-top: 5px; }
              .pin-a4-amount { float: right; font-weight: 700; margin-right: 5px; }
              @media print { body { padding: 0 !important; } }
            </style>
          </head>
          <body>
            <table class="pin-small-table">
              <tbody>${rowsHtml}</tbody>
            </table>
          </body>
        </html>
      `;
    }

    // ─── Method 2: Standard A4 (4-column grid) ──────────────────────────────
    if (style === 'a4') {
      const rows = chunk(pins, 4);
      const rowsHtml = rows
        .map((row) => {
          const cells = row
            .map((p) => {
              const logoUrl = getBase64Logo(p.network);
              const logoHtml = logoUrl
                ? `<img class="pin-a4-logo" src="${logoUrl}" />`
                : `<span class="pin-a4-logo"></span>`;
              return `
                <td>
                  <center><b>${escapeHtml(p.business_name)}</b></center>
                  <br><br>
                  ${logoHtml}
                  <div class="pin-a4-content">
                    <span><b>REF:</b></span>&nbsp;&nbsp;<span><b>${escapeHtml(p.ref)}</b></span><br>
                    <span><b>PIN:</b></span>&nbsp;&nbsp;<span style="font-size:11px"><b>${escapeHtml(formatA4Token(p.pin))}</b></span><br>
                    <span><b>S/N:</b></span>&nbsp;&nbsp;<span>${escapeHtml(p.serial)}</span><br>
                    <span><b>Date:</b></span>&nbsp;&nbsp;<span>${escapeHtml(p.date)}</span><br>
                  </div>
                  <div class="pin-a4-bottom">
                    <span class="pin-a4-amount"><b>${escapeHtml(formatAmount(p.amount))}</b></span>
                    <center><span style="font-size:7px"><b>${escapeHtml(getA4Details(p))}</b></span></center>
                  </div>
                </td>
              `;
            })
            .join('');
          const paddingCells = Array(4 - row.length).fill('<td></td>').join('');
          return `<tr>${cells}${paddingCells}</tr>`;
        })
        .join('');

      return `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
            <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
            <style>
              @page { margin: 2mm; size: portrait; }
              body { background: #FFFFFF; color: #000000; margin: 0; padding: 6px; font-family: Arial, Helvetica, sans-serif; -webkit-text-size-adjust: 100%; }
              a { color: #000000 !important; text-decoration: none !important; }
              .pin-a4-table, .pin-a4-table tr, .pin-a4-table td { border: 1px dashed #000000; padding: 0; vertical-align: top; border-collapse: collapse; }
              .pin-a4-table { width: 100%; max-width: 210mm; margin: 0 auto; table-layout: fixed; background: #FFFFFF; color: #000000; }
              .pin-a4-table td { width: 25%; font-family: Arial, Helvetica, sans-serif; font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: 5px; }
              .pin-a4-logo { float: right; width: 35px; height: 35px; object-fit: contain; }
              .pin-a4-content { padding-left: 10px; padding-right: 60px; margin-top: -19px; }
              .pin-a4-bottom { clear: both; margin-top: 5px; }
              .pin-a4-amount { float: right; font-weight: 700; margin-right: 5px; }
              @media print { body { padding: 0 !important; } }
            </style>
          </head>
          <body>
            <table class="pin-a4-table">
              <tbody>${rowsHtml}</tbody>
            </table>
          </body>
        </html>
      `;
    }

    // ─── Method 3: Mobile Printer (borderless 58mm/80mm thermal) ────────────
    if (style === 'mobile') {
      const cardsHtml = pins
        .map((p) => {
          const logoUrl = getBase64Logo(p.network);
          const logoHtml = logoUrl
            ? `<img class="mobile-logo" src="${logoUrl}" />`
            : `<div class="mobile-logo-placeholder">${escapeHtml(p.network)}</div>`;
          return `
            <div class="mobile-card">
              <div class="mobile-header">
                <div class="mobile-title-wrap">
                  <div class="mobile-biz">${escapeHtml(p.business_name)}</div>
                  <div class="mobile-amount">${escapeHtml(formatAmount(p.amount))}</div>
                </div>
                <div class="mobile-logo-wrap">${logoHtml}</div>
              </div>
              <div class="mobile-content">
                <div class="mobile-row"><span class="mobile-label">S/N:</span><span class="mobile-val">${escapeHtml(p.serial)}</span></div>
                <div class="mobile-row"><span class="mobile-label">PIN:</span><span class="mobile-val-pin">${escapeHtml(formatPIN(p.network, p.pin))}</span></div>
                <div class="mobile-row"><span class="mobile-label">DATE:</span><span class="mobile-val-date">${escapeHtml(p.date)}</span></div>
                <div class="mobile-load">Load: ${escapeHtml(p.load_pin)}</div>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
            <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
            <style>
              @page { margin: 2mm; size: portrait; }
              body { background: #FFFFFF; color: #000000; margin: 0; padding: 0; font-family: Inter, system-ui, -apple-system, Roboto, Arial, sans-serif; -webkit-text-size-adjust: 100%; }
              a { color: #000000 !important; text-decoration: none !important; }
              .mobile-grid { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 8px 12px; width: 100%; box-sizing: border-box; }
              .mobile-card { max-width: 300px; width: 100%; padding: 12px; background: #FFFFFF; color: #000000; box-sizing: border-box; border: none; break-inside: avoid; page-break-inside: avoid; }
              .mobile-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
              .mobile-title-wrap { flex: 1; display: flex; align-items: center; gap: 8px; }
              .mobile-biz { font-size: 13px; text-transform: uppercase; font-weight: 400; }
              .mobile-amount { font-size: 16px; font-weight: 900; }
              .mobile-logo-wrap { flex-shrink: 0; }
              .mobile-logo { width: 48px; height: 48px; object-fit: contain; }
              .mobile-logo-placeholder { width: 48px; height: 48px; border-radius: 24px; border: 1px solid #000000; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 11px; }
              .mobile-content { display: flex; flex-direction: column; gap: 4px; line-height: 1.3; }
              .mobile-row { display: flex; align-items: flex-start; }
              .mobile-label { width: 46px; flex-shrink: 0; font-size: 14px; }
              .mobile-val { font-size: 14px; word-break: break-all; }
              .mobile-val-pin { font-size: 18px; font-weight: 900; white-space: nowrap; }
              .mobile-val-date { font-size: 14px; }
              .mobile-load { font-size: 14px; margin-top: 4px; padding-top: 4px; }
            </style>
          </head>
          <body>
            <div class="mobile-grid">${cardsHtml}</div>
          </body>
        </html>
      `;
    }

    // ─── Method 4: Bluetooth (3 cards per page, auto-fit scale S) ───────────
    const S = computeBluetoothScale(pins, isIOS);
    const printableWidth = isIOS ? '162mm' : '194mm';
    const wrapperPadding = isIOS ? '1mm 2mm' : '2mm 6mm';
    const cardHeight = isIOS ? '78mm' : '88mm';
    const borderPx = isIOS ? 12 : 14;

    const px = (base: number) => `${(base * S).toFixed(2)}px`;
    const pages = chunk(pins, 3);

    const pagesHtml = pages
      .map((pagePins, pageIdx) => {
        const isLastPage = pageIdx === pages.length - 1;
        const cardsHtml = pagePins
          .map((p) => {
            const logoUrl = getBase64Logo(p.network);
            const logoHtml = logoUrl
              ? `<img class="pin-bt-logo" src="${logoUrl}" />`
              : `<div class="pin-bt-logo pin-bt-logo-fallback">${escapeHtml(p.network)}</div>`;
            const formattedPin = formatPIN(p.network, p.pin);
            const dateVal = p.raw_date || p.date;
            const dialText = getBluetoothDetails(p);
            const amountText = formatAmount(p.amount);

            return `
              <div class="pin-bt-card">
                <div class="pin-bt-header">${escapeHtml(p.business_name.toUpperCase())}</div>
                <div class="pin-bt-body">
                  <div class="pin-bt-info">
                    <div class="pin-bt-line"><span class="pin-bt-strong">REF: ${escapeHtml(p.ref)}</span></div>
                    <div class="pin-bt-line"><span class="pin-bt-strong">PIN: </span><span class="pin-bt-pin">${escapeHtml(formattedPin)}</span></div>
                    <div class="pin-bt-line"><span class="pin-bt-strong">S/N: </span><span class="pin-bt-normal">${escapeHtml(p.serial)}</span></div>
                    <div class="pin-bt-line"><span class="pin-bt-strong">Date: </span><span class="pin-bt-normal">${escapeHtml(dateVal)}</span></div>
                  </div>
                  <div class="pin-bt-logo-col">${logoHtml}</div>
                </div>
                <div class="pin-bt-footer">
                  <div class="pin-bt-spacer"></div>
                  <div class="pin-bt-dial">${escapeHtml(dialText)}</div>
                  <div class="pin-bt-amount">${escapeHtml(amountText)}</div>
                </div>
              </div>
            `;
          })
          .join('');

        return `<div class="pin-bt-page${isLastPage ? ' pin-bt-page-last' : ''}">${cardsHtml}</div>`;
      })
      .join('');

    return `
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
          <style>
            @page { margin: 2mm; size: portrait; }
            * { box-sizing: border-box; }
            html, body {
              margin: 0;
              padding: 0;
              background: #FFFFFF;
              color: #000000;
              font-family: "Times New Roman", Times, Georgia, serif;
              -webkit-text-size-adjust: 100%;
            }
            a { color: #000000 !important; text-decoration: none !important; }
            .pin-bt-page {
              width: ${printableWidth};
              margin: 0 auto;
              padding: ${wrapperPadding};
              display: flex;
              flex-direction: column;
              gap: 3mm;
              page-break-after: always;
              break-after: page;
            }
            .pin-bt-page-last {
              page-break-after: auto;
              break-after: auto;
            }
            .pin-bt-card {
              width: 100%;
              height: ${cardHeight};
              border: ${borderPx}px dashed #000000;
              padding: 2.5mm 4.5mm;
              background: #FFFFFF;
              color: #000000;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .pin-bt-header {
              text-align: center;
              text-transform: uppercase;
              white-space: nowrap;
              font-size: ${px(26)};
              font-weight: 900;
              -webkit-text-stroke: 0.4px #000000;
              line-height: 1.12;
              letter-spacing: 0.4px;
            }
            .pin-bt-body {
              display: flex;
              flex-direction: row;
              justify-content: space-between;
              align-items: center;
              gap: ${px(10)};
            }
            .pin-bt-info {
              display: flex;
              flex-direction: column;
              line-height: 1.2;
              white-space: nowrap;
            }
            .pin-bt-line {
              white-space: nowrap;
              line-height: 1.2;
            }
            .pin-bt-strong {
              font-size: ${px(26)};
              font-weight: 900;
              -webkit-text-stroke: 0.4px #000000;
            }
            .pin-bt-pin {
              font-size: ${px(33)};
              font-weight: 900;
              -webkit-text-stroke: 0.95px #000000;
              letter-spacing: 0.3px;
            }
            .pin-bt-normal {
              font-size: ${px(26)};
              font-weight: 400;
              -webkit-text-stroke: 0;
            }
            .pin-bt-logo-col {
              flex-shrink: 0;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .pin-bt-logo {
              width: ${px(82)};
              height: ${px(82)};
              border-radius: 50%;
              object-fit: contain;
            }
            .pin-bt-logo-fallback {
              border: 2px solid #000000;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: ${px(18)};
              font-weight: 900;
            }
            .pin-bt-footer {
              display: flex;
              flex-direction: row;
              align-items: baseline;
              justify-content: space-between;
              gap: ${px(8)};
            }
            .pin-bt-spacer {
              width: ${px(20)};
              flex-shrink: 0;
            }
            .pin-bt-dial {
              flex: 1;
              text-align: center;
              white-space: nowrap;
              font-size: ${px(21)};
              font-weight: 900;
              -webkit-text-stroke: 0.45px #000000;
              line-height: 1.15;
            }
            .pin-bt-amount {
              min-width: ${px(60)};
              text-align: right;
              white-space: nowrap;
              font-size: ${px(23)};
              font-weight: 900;
              -webkit-text-stroke: 0.5px #000000;
              flex-shrink: 0;
            }
          </style>
        </head>
        <body>
          ${pagesHtml}
        </body>
      </html>
    `;
  };

  const openAlternativePrintPage = async () => {
    const rawSite = String(Config.WEBSITE_URL || '').trim();
    const withProto = /^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`;
    const baseOrigin = withProto.replace(/\/(api|app)\/?$/i, '').replace(/\/+$/, '');
    const altRef = encodeURIComponent(
      String(pins[0]?.transref || params.id || pins[0]?.ref || ''),
    );
    const url = altRef ? `${baseOrigin}/print-pin/${altRef}` : `${baseOrigin}/print-pin`;
    await runWithoutAppLock(() =>
      WebBrowser.openBrowserAsync(url, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        enableBarCollapsing: true,
      }),
    );
  };

  const handleActionComplete = async (style: PrintStyleId) => {
    setSelectedStyle(style);
    setShowStyleModal(false);

    try {
      if (style === 'alternative') {
        await openAlternativePrintPage();
        return;
      }

      const html = generateHtml(style);
      if (printActionType === 'print') {
        await runWithoutAppLock(() => Print.printAsync({ html }));
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        await runWithoutAppLock(() => Sharing.shareAsync(uri));
      }
    } catch {
      showAlert({
        title: 'Error',
        message: `Failed to ${printActionType} voucher.`,
        type: 'error',
      });
    }
  };

  const openStyleSelection = (type: 'print' | 'share') => {
    setPrintActionType(type);
    setShowStyleModal(true);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.headerBtn, { backgroundColor: colors.surface }]}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text
            style={[
              styles.headerTitle,
              { color: colors.textPrimary, fontFamily: fonts?.extraBold },
            ]}
          >
            PRINT PIN
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => openStyleSelection('share')}
            disabled={pins.length === 0 || isInitializing}
            style={[
              styles.headerBtn,
              { backgroundColor: colors.surface, opacity: isInitializing ? 0.5 : 1 },
            ]}
          >
            <Ionicons name="share-social-outline" size={22} color={primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => openStyleSelection('print')}
            disabled={pins.length === 0 || isInitializing}
            style={[
              styles.printBtn,
              { backgroundColor: primary, opacity: isInitializing ? 0.5 : 1 },
            ]}
          >
            <Ionicons name="print" size={18} color="#FFF" style={{ marginRight: 6 }} />
            <Text style={[styles.printBtnText, { fontFamily: fonts?.bold }]}>Print</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {loading || isInitializing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={primary} size="large" />
            <Text
              style={[
                styles.loadingText,
                { color: colors.textSecondary, fontFamily: fonts?.medium },
              ]}
            >
              {isInitializing ? 'Preparing vouchers...' : 'Fetching your PINs...'}
            </Text>
          </View>
        ) : pins.length === 0 ? (
          <View style={[styles.emptyContainer, { backgroundColor: colors.surface }]}>
            <View style={[styles.emptyIconWrap, { backgroundColor: colors.background }]}>
              <Ionicons name="phone-portrait-outline" size={48} color={colors.textSecondary} />
            </View>
            <Text
              style={[
                styles.emptyTitle,
                { color: colors.textPrimary, fontFamily: fonts?.extraBold },
              ]}
            >
              No PINs Found
            </Text>
            <Text
              style={[
                styles.emptySub,
                { color: colors.textSecondary, fontFamily: fonts?.regular },
              ]}
            >
              You haven&apos;t purchased any pins yet.
            </Text>
          </View>
        ) : (
          <View style={styles.voucherGrid}>
            {pins.map((p, i) => (
              <VoucherCard key={i} data={p} getNetworkLogo={getNetworkLogo} />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Style Selection Modal */}
      <Modal
        visible={showStyleModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowStyleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowStyleModal(false)} />
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: colors.textPrimary, fontFamily: fonts?.extraBold },
                  ]}
                >
                  Select Print Style
                </Text>
                <Text
                  style={[
                    styles.modalSub,
                    { color: colors.textSecondary, fontFamily: fonts?.regular },
                  ]}
                >
                  Choose print format for your voucher
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowStyleModal(false)}
                style={[styles.closeBtn, { backgroundColor: colors.inputBg }]}
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ maxHeight: 420 }}
              contentContainerStyle={styles.modalBody}
              showsVerticalScrollIndicator={false}
            >
              {PRINT_STYLES.map((opt) => {
                const isSelected = selectedStyle === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.styleOption,
                      {
                        backgroundColor: isSelected ? `${primary}12` : colors.inputBg,
                        borderColor: isSelected ? primary : colors.border,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                    onPress={() => handleActionComplete(opt.id)}
                  >
                    <View style={[styles.styleIconWrap, { backgroundColor: `${primary}20` }]}>
                      <Ionicons name={opt.icon as any} size={24} color={primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text
                          style={[
                            styles.styleOptionName,
                            { color: colors.textPrimary, fontFamily: fonts?.bold },
                          ]}
                        >
                          {opt.name}
                        </Text>
                        {opt.isDefault ? (
                          <View
                            style={{
                              backgroundColor: `${primary}20`,
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                              borderRadius: 6,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: '700',
                                color: primary,
                                fontFamily: fonts?.bold,
                              }}
                            >
                              Default
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={[styles.styleOptionDesc, { color: colors.textSecondary }]}>
                        {opt.desc}
                      </Text>
                    </View>
                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'chevron-forward'}
                      size={20}
                      color={isSelected ? primary : colors.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { fontSize: 20, fontWeight: '900', letterSpacing: -0.5 },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  printBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  printBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  container: { padding: 16 },
  loadingContainer: { marginTop: 100, alignItems: 'center' },
  loadingText: { marginTop: 16, fontSize: 14, fontWeight: '600' },
  emptyContainer: {
    marginTop: 60,
    padding: 32,
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', marginBottom: 8 },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  voucherGrid: { gap: 12 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', marginBottom: 4 },
  modalSub: { fontSize: 14 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  modalBody: { gap: 12, paddingBottom: 8 },
  styleOption: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16 },
  styleIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  styleOptionName: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  styleOptionDesc: { fontSize: 12 },
});
