import { AirlineInfo } from '../types/aviation';

/**
 * Curated global airline directory mapping ICAO 3-letter callsign prefixes (and IATA codes)
 * to real airline metadata and public Airhex/Kiwi square airline tail/logo CDN URLs when available.
 */
export const AIRLINES: AirlineInfo[] = [
  { icao: 'AIC', iata: 'AI', name: 'Air India', callsign: 'AIRINDIA', country: 'IN', logoUrl: 'https://images.kiwi.com/airlines/64/AI.png' },
  { icao: 'IGO', iata: '6E', name: 'IndiGo', callsign: 'IFLY', country: 'IN', logoUrl: 'https://images.kiwi.com/airlines/64/6E.png' },
  { icao: 'VTI', iata: 'UK', name: 'Vistara', callsign: 'VISTARA', country: 'IN', logoUrl: 'https://images.kiwi.com/airlines/64/UK.png' },
  { icao: 'SEJ', iata: 'SG', name: 'SpiceJet', callsign: 'SPICEJET', country: 'IN', logoUrl: 'https://images.kiwi.com/airlines/64/SG.png' },
  { icao: 'AKJ', iata: 'QP', name: 'Akasa Air', callsign: 'AKASA AIR', country: 'IN', logoUrl: 'https://images.kiwi.com/airlines/64/QP.png' },
  { icao: 'AXB', iata: 'IX', name: 'Air India Express', callsign: 'EXPRESS INDIA', country: 'IN', logoUrl: 'https://images.kiwi.com/airlines/64/IX.png' },
  { icao: 'UAE', iata: 'EK', name: 'Emirates', callsign: 'EMIRATES', country: 'AE', logoUrl: 'https://images.kiwi.com/airlines/64/EK.png' },
  { icao: 'ETD', iata: 'EY', name: 'Etihad Airways', callsign: 'ETIHAD', country: 'AE', logoUrl: 'https://images.kiwi.com/airlines/64/EY.png' },
  { icao: 'QTR', iata: 'QR', name: 'Qatar Airways', callsign: 'QATARI', country: 'QA', logoUrl: 'https://images.kiwi.com/airlines/64/QR.png' },
  { icao: 'FDB', iata: 'FZ', name: 'flydubai', callsign: 'SKYDUBAI', country: 'AE', logoUrl: 'https://images.kiwi.com/airlines/64/FZ.png' },
  { icao: 'SVA', iata: 'SV', name: 'Saudia', callsign: 'SAUDIA', country: 'SA', logoUrl: 'https://images.kiwi.com/airlines/64/SV.png' },
  { icao: 'OMA', iata: 'WY', name: 'Oman Air', callsign: 'OMAN AIR', country: 'OM', logoUrl: 'https://images.kiwi.com/airlines/64/WY.png' },
  { icao: 'GFA', iata: 'GF', name: 'Gulf Air', callsign: 'GULF AIR', country: 'BH', logoUrl: 'https://images.kiwi.com/airlines/64/GF.png' },
  { icao: 'KAC', iata: 'KU', name: 'Kuwait Airways', callsign: 'KUWAITI', country: 'KW', logoUrl: 'https://images.kiwi.com/airlines/64/KU.png' },
  { icao: 'THY', iata: 'TK', name: 'Turkish Airlines', callsign: 'TURKISH', country: 'TR', logoUrl: 'https://images.kiwi.com/airlines/64/TK.png' },
  { icao: 'DLH', iata: 'LH', name: 'Lufthansa', callsign: 'LUFTHANSA', country: 'DE', logoUrl: 'https://images.kiwi.com/airlines/64/LH.png' },
  { icao: 'BAW', iata: 'BA', name: 'British Airways', callsign: 'SPEEDBIRD', country: 'GB', logoUrl: 'https://images.kiwi.com/airlines/64/BA.png' },
  { icao: 'AFR', iata: 'AF', name: 'Air France', callsign: 'AIRFRANS', country: 'FR', logoUrl: 'https://images.kiwi.com/airlines/64/AF.png' },
  { icao: 'KLM', iata: 'KL', name: 'KLM Royal Dutch Airlines', callsign: 'KLM', country: 'NL', logoUrl: 'https://images.kiwi.com/airlines/64/KL.png' },
  { icao: 'SWR', iata: 'LX', name: 'SWISS', callsign: 'SWISS', country: 'CH', logoUrl: 'https://images.kiwi.com/airlines/64/LX.png' },
  { icao: 'AUA', iata: 'OS', name: 'Austrian Airlines', callsign: 'AUSTRIAN', country: 'AT', logoUrl: 'https://images.kiwi.com/airlines/64/OS.png' },
  { icao: 'IBE', iata: 'IB', name: 'Iberia', callsign: 'IBERIA', country: 'ES', logoUrl: 'https://images.kiwi.com/airlines/64/IB.png' },
  { icao: 'ITY', iata: 'AZ', name: 'ITA Airways', callsign: 'ITARROW', country: 'IT', logoUrl: 'https://images.kiwi.com/airlines/64/AZ.png' },
  { icao: 'SAS', iata: 'SK', name: 'Scandinavian Airlines', callsign: 'SCANDINAVIAN', country: 'SE', logoUrl: 'https://images.kiwi.com/airlines/64/SK.png' },
  { icao: 'FIN', iata: 'AY', name: 'Finnair', callsign: 'FINNAIR', country: 'FI', logoUrl: 'https://images.kiwi.com/airlines/64/AY.png' },
  { icao: 'RYR', iata: 'FR', name: 'Ryanair', callsign: 'RYANAIR', country: 'IE', logoUrl: 'https://images.kiwi.com/airlines/64/FR.png' },
  { icao: 'EZY', iata: 'U2', name: 'easyJet', callsign: 'EASY', country: 'GB', logoUrl: 'https://images.kiwi.com/airlines/64/U2.png' },
  { icao: 'WZZ', iata: 'W6', name: 'Wizz Air', callsign: 'WIZZAIR', country: 'HU', logoUrl: 'https://images.kiwi.com/airlines/64/W6.png' },
  { icao: 'EIN', iata: 'EI', name: 'Aer Lingus', callsign: 'SHAMROCK', country: 'IE', logoUrl: 'https://images.kiwi.com/airlines/64/EI.png' },
  { icao: 'TAP', iata: 'TP', name: 'TAP Air Portugal', callsign: 'AIR PORTUGAL', country: 'PT', logoUrl: 'https://images.kiwi.com/airlines/64/TP.png' },
  { icao: 'LOT', iata: 'LO', name: 'LOT Polish Airlines', callsign: 'POLLOT', country: 'PL', logoUrl: 'https://images.kiwi.com/airlines/64/LO.png' },
  { icao: 'DAL', iata: 'DL', name: 'Delta Air Lines', callsign: 'DELTA', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/DL.png' },
  { icao: 'UAL', iata: 'UA', name: 'United Airlines', callsign: 'UNITED', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/UA.png' },
  { icao: 'AAL', iata: 'AA', name: 'American Airlines', callsign: 'AMERICAN', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/AA.png' },
  { icao: 'SWA', iata: 'WN', name: 'Southwest Airlines', callsign: 'SOUTHWEST', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/WN.png' },
  { icao: 'JBU', iata: 'B6', name: 'JetBlue Airways', callsign: 'JETBLUE', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/B6.png' },
  { icao: 'ASA', iata: 'AS', name: 'Alaska Airlines', callsign: 'ALASKA', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/AS.png' },
  { icao: 'NKS', iata: 'NK', name: 'Spirit Airlines', callsign: 'SPIRIT WINGS', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/NK.png' },
  { icao: 'FFT', iata: 'F9', name: 'Frontier Airlines', callsign: 'FRONTIER FLIGHT', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/F9.png' },
  { icao: 'ACA', iata: 'AC', name: 'Air Canada', callsign: 'AIR CANADA', country: 'CA', logoUrl: 'https://images.kiwi.com/airlines/64/AC.png' },
  { icao: 'WJA', iata: 'WS', name: 'WestJet', callsign: 'WESTJET', country: 'CA', logoUrl: 'https://images.kiwi.com/airlines/64/WS.png' },
  { icao: 'AMX', iata: 'AM', name: 'Aeromexico', callsign: 'AEROMEXICO', country: 'MX', logoUrl: 'https://images.kiwi.com/airlines/64/AM.png' },
  { icao: 'LAN', iata: 'LA', name: 'LATAM Airlines', callsign: 'LAN CHILE', country: 'CL', logoUrl: 'https://images.kiwi.com/airlines/64/LA.png' },
  { icao: 'AZU', iata: 'AD', name: 'Azul Brazilian Airlines', callsign: 'AZUL', country: 'BR', logoUrl: 'https://images.kiwi.com/airlines/64/AD.png' },
  { icao: 'GLO', iata: 'G3', name: 'GOL Linhas Aereas', callsign: 'GOL TRANSPORTE', country: 'BR', logoUrl: 'https://images.kiwi.com/airlines/64/G3.png' },
  { icao: 'AVA', iata: 'AV', name: 'Avianca', callsign: 'AVIANCA', country: 'CO', logoUrl: 'https://images.kiwi.com/airlines/64/AV.png' },
  { icao: 'SIA', iata: 'SQ', name: 'Singapore Airlines', callsign: 'SINGAPORE', country: 'SG', logoUrl: 'https://images.kiwi.com/airlines/64/SQ.png' },
  { icao: 'CPA', iata: 'CX', name: 'Cathay Pacific', callsign: 'CATHAY', country: 'HK', logoUrl: 'https://images.kiwi.com/airlines/64/CX.png' },
  { icao: 'ANA', iata: 'NH', name: 'All Nippon Airways', callsign: 'ALL NIPPON', country: 'JP', logoUrl: 'https://images.kiwi.com/airlines/64/NH.png' },
  { icao: 'JAL', iata: 'JL', name: 'Japan Airlines', callsign: 'JAPANAIR', country: 'JP', logoUrl: 'https://images.kiwi.com/airlines/64/JL.png' },
  { icao: 'KAL', iata: 'KE', name: 'Korean Air', callsign: 'KOREANAIR', country: 'KR', logoUrl: 'https://images.kiwi.com/airlines/64/KE.png' },
  { icao: 'AAR', iata: 'OZ', name: 'Asiana Airlines', callsign: 'ASIANA', country: 'KR', logoUrl: 'https://images.kiwi.com/airlines/64/OZ.png' },
  { icao: 'CCA', iata: 'CA', name: 'Air China', callsign: 'AIR CHINA', country: 'CN', logoUrl: 'https://images.kiwi.com/airlines/64/CA.png' },
  { icao: 'CSN', iata: 'CZ', name: 'China Southern Airlines', callsign: 'CHINA SOUTHERN', country: 'CN', logoUrl: 'https://images.kiwi.com/airlines/64/CZ.png' },
  { icao: 'CES', iata: 'MU', name: 'China Eastern Airlines', callsign: 'CHINA EASTERN', country: 'CN', logoUrl: 'https://images.kiwi.com/airlines/64/MU.png' },
  { icao: 'CAL', iata: 'CI', name: 'China Airlines', callsign: 'DYNASTY', country: 'TW', logoUrl: 'https://images.kiwi.com/airlines/64/CI.png' },
  { icao: 'EVA', iata: 'BR', name: 'EVA Air', callsign: 'EVA', country: 'TW', logoUrl: 'https://images.kiwi.com/airlines/64/BR.png' },
  { icao: 'THA', iata: 'TG', name: 'Thai Airways', callsign: 'THAI', country: 'TH', logoUrl: 'https://images.kiwi.com/airlines/64/TG.png' },
  { icao: 'MAS', iata: 'MH', name: 'Malaysia Airlines', callsign: 'MALAYSIAN', country: 'MY', logoUrl: 'https://images.kiwi.com/airlines/64/MH.png' },
  { icao: 'AXM', iata: 'AK', name: 'AirAsia', callsign: 'RED CAP', country: 'MY', logoUrl: 'https://images.kiwi.com/airlines/64/AK.png' },
  { icao: 'GIA', iata: 'GA', name: 'Garuda Indonesia', callsign: 'INDONESIA', country: 'ID', logoUrl: 'https://images.kiwi.com/airlines/64/GA.png' },
  { icao: 'HVN', iata: 'VN', name: 'Vietnam Airlines', callsign: 'VIET NAM', country: 'VN', logoUrl: 'https://images.kiwi.com/airlines/64/VN.png' },
  { icao: 'PAL', iata: 'PR', name: 'Philippine Airlines', callsign: 'PHILIPPINE', country: 'PH', logoUrl: 'https://images.kiwi.com/airlines/64/PR.png' },
  { icao: 'QFA', iata: 'QF', name: 'Qantas', callsign: 'QANTAS', country: 'AU', logoUrl: 'https://images.kiwi.com/airlines/64/QF.png' },
  { icao: 'VOZ', iata: 'VA', name: 'Virgin Australia', callsign: 'VELOCITY', country: 'AU', logoUrl: 'https://images.kiwi.com/airlines/64/VA.png' },
  { icao: 'JST', iata: 'JQ', name: 'Jetstar Airways', callsign: 'JETSTAR', country: 'AU', logoUrl: 'https://images.kiwi.com/airlines/64/JQ.png' },
  { icao: 'ANZ', iata: 'NZ', name: 'Air New Zealand', callsign: 'NEW ZEALAND', country: 'NZ', logoUrl: 'https://images.kiwi.com/airlines/64/NZ.png' },
  { icao: 'ETH', iata: 'ET', name: 'Ethiopian Airlines', callsign: 'ETHIOPIAN', country: 'ET', logoUrl: 'https://images.kiwi.com/airlines/64/ET.png' },
  { icao: 'SAA', iata: 'SA', name: 'South African Airways', callsign: 'SPRINGBOK', country: 'ZA', logoUrl: 'https://images.kiwi.com/airlines/64/SA.png' },
  { icao: 'MSR', iata: 'MS', name: 'EgyptAir', callsign: 'EGYPTAIR', country: 'EG', logoUrl: 'https://images.kiwi.com/airlines/64/MS.png' },
  { icao: 'KQA', iata: 'KQ', name: 'Kenya Airways', callsign: 'KENYA', country: 'KE', logoUrl: 'https://images.kiwi.com/airlines/64/KQ.png' },
  { icao: 'RAM', iata: 'AT', name: 'Royal Air Maroc', callsign: 'ROYALAIR MAROC', country: 'MA', logoUrl: 'https://images.kiwi.com/airlines/64/AT.png' },
  { icao: 'FDX', iata: 'FX', name: 'FedEx Express', callsign: 'FEDEX', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/FX.png' },
  { icao: 'UPS', iata: '5X', name: 'UPS Airlines', callsign: 'UPS', country: 'US', logoUrl: 'https://images.kiwi.com/airlines/64/5X.png' },
  { icao: 'BCS', iata: 'QY', name: 'European Air Transport (DHL)', callsign: 'EUROTRANS', country: 'DE', logoUrl: 'https://images.kiwi.com/airlines/64/QY.png' },
  { icao: 'CLX', iata: 'CV', name: 'Cargolux', callsign: 'CARGOLUX', country: 'LU', logoUrl: 'https://images.kiwi.com/airlines/64/CV.png' },
  { icao: 'VIR', iata: 'VS', name: 'Virgin Atlantic', callsign: 'VIRGIN', country: 'GB', logoUrl: 'https://images.kiwi.com/airlines/64/VS.png' },
  { icao: 'BEL', iata: 'SN', name: 'Brussels Airlines', callsign: 'BEELINE', country: 'BE', logoUrl: 'https://images.kiwi.com/airlines/64/SN.png' },
  { icao: 'ICE', iata: 'FI', name: 'Icelandair', callsign: 'ICEAIR', country: 'IS', logoUrl: 'https://images.kiwi.com/airlines/64/FI.png' },
  { icao: 'NAX', iata: 'DY', name: 'Norwegian Air Shuttle', callsign: 'NOR SHUTTLE', country: 'NO', logoUrl: 'https://images.kiwi.com/airlines/64/DY.png' },
  { icao: 'AFL', iata: 'SU', name: 'Aeroflot', callsign: 'AEROFLOT', country: 'RU', logoUrl: 'https://images.kiwi.com/airlines/64/SU.png' },
  { icao: 'SBI', iata: 'S7', name: 'S7 Airlines', callsign: 'SIBERIAN AIRLINES', country: 'RU', logoUrl: 'https://images.kiwi.com/airlines/64/S7.png' },
  { icao: 'ALK', iata: 'UL', name: 'SriLankan Airlines', callsign: 'SRILANKAN', country: 'LK', logoUrl: 'https://images.kiwi.com/airlines/64/UL.png' },
  { icao: 'PIA', iata: 'PK', name: 'Pakistan International Airlines', callsign: 'PAKISTAN', country: 'PK', logoUrl: 'https://images.kiwi.com/airlines/64/PK.png' },
  { icao: 'BBC', iata: 'BG', name: 'Biman Bangladesh Airlines', callsign: 'BANGLADESH', country: 'BD', logoUrl: 'https://images.kiwi.com/airlines/64/BG.png' },
  { icao: 'RNA', iata: 'RA', name: 'Nepal Airlines', callsign: 'ROYAL NEPAL', country: 'NP', logoUrl: 'https://images.kiwi.com/airlines/64/RA.png' },
  { icao: 'ELY', iata: 'LY', name: 'El Al', callsign: 'ELAL', country: 'IL', logoUrl: 'https://images.kiwi.com/airlines/64/LY.png' },
  { icao: 'RJA', iata: 'RJ', name: 'Royal Jordanian', callsign: 'JORDANIAN', country: 'JO', logoUrl: 'https://images.kiwi.com/airlines/64/RJ.png' },
  { icao: 'MEA', iata: 'ME', name: 'Middle East Airlines', callsign: 'CEDAR JET', country: 'LB', logoUrl: 'https://images.kiwi.com/airlines/64/ME.png' },
  { icao: 'TOM', iata: 'BY', name: 'TUI Airways', callsign: 'TOMJET', country: 'GB', logoUrl: 'https://images.kiwi.com/airlines/64/BY.png' },
  { icao: 'CFG', iata: 'DE', name: 'Condor', callsign: 'CONDOR', country: 'DE', logoUrl: 'https://images.kiwi.com/airlines/64/DE.png' },
  { icao: 'EWG', iata: 'EW', name: 'Eurowings', callsign: 'EUROWINGS', country: 'DE', logoUrl: 'https://images.kiwi.com/airlines/64/EW.png' },
  { icao: 'VLG', iata: 'VY', name: 'Vueling', callsign: 'VUELING', country: 'ES', logoUrl: 'https://images.kiwi.com/airlines/64/VY.png' },
  { icao: 'AEE', iata: 'A3', name: 'Aegean Airlines', callsign: 'AEGEAN', country: 'GR', logoUrl: 'https://images.kiwi.com/airlines/64/A3.png' },
  { icao: 'TRA', iata: 'HV', name: 'Transavia', callsign: 'TRANSAVIA', country: 'NL', logoUrl: 'https://images.kiwi.com/airlines/64/HV.png' },
];

const byIcao = new Map<string, AirlineInfo>();
const byIata = new Map<string, AirlineInfo>();

for (const airline of AIRLINES) {
  byIcao.set(airline.icao.toUpperCase(), airline);
  if (airline.iata) {
    byIata.set(airline.iata.toUpperCase(), airline);
  }
}

export function resolveAirlineFromCallsign(callsign: string | null | undefined): {
  airline: AirlineInfo | null;
  flightNumber: string | null;
} {
  if (!callsign) return { airline: null, flightNumber: null };
  const cleaned = callsign.trim().toUpperCase();
  if (!cleaned) return { airline: null, flightNumber: null };

  const match3 = cleaned.match(/^([A-Z]{3})([0-9A-Z]+)$/);
  if (match3) {
    const [, prefix, num] = match3;
    const airline = byIcao.get(prefix) ?? null;
    if (airline?.iata && /^\d+[A-Z]?$/.test(num)) {
      return { airline, flightNumber: `${airline.iata}${num}` };
    }
    return { airline, flightNumber: cleaned };
  }

  const match2 = cleaned.match(/^([A-Z0-9]{2})(\d+[A-Z]?)$/);
  if (match2) {
    const [, prefix] = match2;
    const airline = byIata.get(prefix) ?? null;
    return { airline, flightNumber: cleaned };
  }

  return { airline: null, flightNumber: null };
}

export function findAirlineByCode(code: string): AirlineInfo | null {
  const clean = code.trim().toUpperCase();
  return byIcao.get(clean) ?? byIata.get(clean) ?? null;
}
