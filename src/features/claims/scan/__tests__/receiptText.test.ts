import { findAmount, findCategory, findDay, findShop, readReceiptText } from '../receiptText';

const PETROL = `PETRONAS JALAN AMPANG
MESRA RETAIL SDN BHD (123456-X)
TEL: 03-0000 0000
DATE 21/12/2026 18:42
PUMP 04 RON95
34.15 L x 2.05
SUBTOTAL 70.00
TOTAL RM 70.00
CASH 100.00
CHANGE 30.00
THANK YOU`;

const MEAL = `** RESIT RASMI **
RESTORAN SERI MELATI
Tarikh: 3 DIS 2026
Nasi lemak 2 x 8.50 17.00
Teh ais 2 x 2.80 5.60
Service charge 10% 2.26
JUMLAH BESAR
RM 24.86
TUNAI 50.00
BAKI 25.14`;

describe('reading a receipt', () => {
  it('finds the total, date, kind and shop', () => {
    expect(readReceiptText(PETROL)).toEqual({ amount: 7000, day: '2026-12-21', category: 'petrol', shop: 'Petronas Jalan Ampang' });
    expect(readReceiptText(MEAL)).toEqual({ amount: 2486, day: '2026-12-03', category: 'meals', shop: 'Restoran Seri Melati' });
  });

  it('takes the strongest total, never the cash or the change', () => {
    expect(findAmount('Total 12.00\nGRAND TOTAL 13,212.72\nCASH 14,000.00')).toBe(1321272);
    expect(findAmount('TUNAI 50.00\nBAKI 37.50')).toBeNull();
    expect(findAmount('Parking 2 hours\n4.00')).toBe(400);
    expect(findAmount('SST 6% 1.20')).toBeNull();
    expect(findAmount('')).toBeNull();
  });

  it('reads dates written in different ways, and skips impossible ones', () => {
    expect(findDay('2026-12-05 10:00')).toBe('2026-12-05');
    expect(findDay('12/24/26')).toBe('2026-12-24');
    expect(findDay('Dec 5, 2026')).toBe('2026-12-05');
    expect(findDay('05.01.2027')).toBe('2027-01-05');
    expect(findDay('31/02/2026')).toBeNull();
    expect(findDay('INV 99/01/02/2026/7')).toBeNull();
    expect(findDay('01/01/2020\nDATE: 02/12/2026')).toBe('2026-12-02');
  });

  it('knows parking, toll and petrol, and says nothing when unsure', () => {
    expect(findCategory('KLCC Car Park Payment')).toBe('parking');
    expect(findCategory('PLUS TOL SUNGAI BESI')).toBe('toll');
    expect(findCategory('Diesel B10')).toBe('petrol');
    expect(findCategory('Popular Bookstore')).toBeNull();
  });

  it('skips lines that are not a shop name', () => {
    expect(findShop('TAX INVOICE\n12345678\nKedai Buku Maju')).toBe('Kedai Buku Maju');
    expect(findShop('123 456')).toBeNull();
  });
});
