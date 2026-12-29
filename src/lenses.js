export const LENS_PROFILES = [
  {
    id: 'std-35',
    brand: 'Standard',
    name: 'Standard 35mm',
    shortName: 'STD 35',
    focal: '35mm f/2',
    accent: '#a1a1aa',
    description: 'Ống kính tiêu chuẩn sắc nét, màu trung tính, không biến dạng quang học.',
    optics: {
      vignette: 0.0,
      ca: 0.0,
      edgeSoftness: 0.0,
      bloomBoost: 0.0,
      anamorphicFlare: 0.0,
      coatingWarmth: 0.0,
      coatingTint: 0.0,
      microContrast: 0.0
    }
  },
  {
    id: 'leica-summilux-35',
    brand: 'Leica',
    name: 'Leica Summilux 35',
    shortName: 'LEICA 35',
    focal: '35mm f/1.4',
    accent: '#e11d48',
    description: 'Chất ảnh 3D Pop đặc trưng Leica: tương phản vi mô sâu, tối góc mềm, highlight trong.',
    optics: {
      vignette: 0.16,
      ca: 0.08,
      edgeSoftness: 0.14,
      bloomBoost: 0.12,
      anamorphicFlare: 0.0,
      coatingWarmth: 0.03,
      coatingTint: 0.01,
      microContrast: 0.09
    }
  },
  {
    id: 'zeiss-planar-50',
    brand: 'Zeiss',
    name: 'Zeiss Planar 50',
    shortName: 'ZEISS 50',
    focal: '50mm f/1.4',
    accent: '#2563eb',
    description: 'Lớp phủ T* trứ danh: sắc nét lạnh nhẹ, màu sâu, tách khối rõ ràng.',
    optics: {
      vignette: 0.14,
      ca: 0.05,
      edgeSoftness: 0.08,
      bloomBoost: 0.06,
      anamorphicFlare: 0.0,
      coatingWarmth: -0.04,
      coatingTint: 0.0,
      microContrast: 0.12
    }
  },
  {
    id: 'canon-fd-50',
    brand: 'Canon',
    name: 'Canon FD 50mm',
    shortName: 'CANON FD',
    focal: '50mm f/1.4',
    accent: '#ef4444',
    description: 'Ống kính vintage thập niên 70: lớp phủ ấm dịu, glow nhẹ ở vùng sáng, mượt da.',
    optics: {
      vignette: 0.2,
      ca: 0.18,
      edgeSoftness: 0.24,
      bloomBoost: 0.24,
      anamorphicFlare: 0.0,
      coatingWarmth: 0.07,
      coatingTint: 0.01,
      microContrast: -0.04
    }
  },
  {
    id: 'fujinon-xf-35',
    brand: 'Fujinon',
    name: 'Fujinon XF 35',
    shortName: 'FUJINON',
    focal: '35mm f/1.4',
    accent: '#22c55e',
    description: 'Ống kính "ma thuật" của Fujifilm: chuyển vùng sáng mềm mại, ấm nhẹ tự nhiên.',
    optics: {
      vignette: 0.15,
      ca: 0.1,
      edgeSoftness: 0.18,
      bloomBoost: 0.16,
      anamorphicFlare: 0.0,
      coatingWarmth: 0.04,
      coatingTint: -0.01,
      microContrast: 0.03
    }
  },
  {
    id: 'helios-44-2',
    brand: 'Helios',
    name: 'Helios 44-2 58mm',
    shortName: 'HELIOS',
    focal: '58mm f/2',
    accent: '#f59e0b',
    description: 'Huyền thoại Liên Xô: rìa ảnh mềm xoáy cổ điển, viền quang sai nhẹ, vignette đậm.',
    optics: {
      vignette: 0.34,
      ca: 0.32,
      edgeSoftness: 0.48,
      bloomBoost: 0.28,
      anamorphicFlare: 0.0,
      coatingWarmth: 0.05,
      coatingTint: -0.03,
      microContrast: -0.06
    }
  },
  {
    id: 'cooke-anamorphic',
    brand: 'Cooke',
    name: 'Cooke Anamorphic',
    shortName: 'COOKE 40',
    focal: '40mm T2.3',
    accent: '#38bdf8',
    description: '"The Cooke Look" Hollywood: tông da ấm mịn, vệt lóa ngang xanh lam đặc trưng rạp phim.',
    optics: {
      vignette: 0.24,
      ca: 0.22,
      edgeSoftness: 0.26,
      bloomBoost: 0.3,
      anamorphicFlare: 0.65,
      coatingWarmth: 0.06,
      coatingTint: 0.01,
      microContrast: -0.02
    }
  },
  {
    id: 'arri-anamorphic',
    brand: 'ARRI',
    name: 'ARRI Master Ana',
    shortName: 'ARRI ANA',
    focal: '50mm T1.9',
    accent: '#0ea5e9',
    description: 'Ống kính điện ảnh chuẩn rạp IMAX: nét sạch, vệt lóa ngang tinh tế, bóng đổ sâu.',
    optics: {
      vignette: 0.18,
      ca: 0.12,
      edgeSoftness: 0.12,
      bloomBoost: 0.18,
      anamorphicFlare: 0.45,
      coatingWarmth: -0.02,
      coatingTint: 0.0,
      microContrast: 0.08
    }
  },
  {
    id: 'contax-g45',
    brand: 'Contax',
    name: 'Contax G 45mm',
    shortName: 'CONTAX',
    focal: '45mm f/2',
    accent: '#d4d4d8',
    description: 'Quang học Carl Zeiss Planar G: sắc nét kinh ngạc, trong vắt, màu rực tinh tế.',
    optics: {
      vignette: 0.12,
      ca: 0.06,
      edgeSoftness: 0.06,
      bloomBoost: 0.08,
      anamorphicFlare: 0.0,
      coatingWarmth: 0.01,
      coatingTint: 0.01,
      microContrast: 0.1
    }
  },
  {
    id: 'disposable-30',
    brand: 'Plastic',
    name: 'Disposable 30mm',
    shortName: 'TOY 30',
    focal: '30mm f/11',
    accent: '#eab308',
    description: 'Ống kính nhựa máy chụp 1 lần: tối góc nặng, quang sai màu rìa rõ, siêu hoài niệm.',
    optics: {
      vignette: 0.45,
      ca: 0.55,
      edgeSoftness: 0.52,
      bloomBoost: 0.22,
      anamorphicFlare: 0.0,
      coatingWarmth: 0.05,
      coatingTint: -0.04,
      microContrast: -0.08
    }
  }
];

export function getLensById(id) {
  return LENS_PROFILES.find((l) => l.id === id) || LENS_PROFILES[0];
}
