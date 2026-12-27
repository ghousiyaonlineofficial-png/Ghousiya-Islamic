export interface KarachiTownOption {
  id: string;
  nameEn: string;
  nameUr: string;
  lat: number;
  lng: number;
}

export interface KarachiDistrictOption {
  districtId: string;
  districtNameEn: string;
  districtNameUr: string;
  towns: KarachiTownOption[];
}

export const KARACHI_DISTRICTS: KarachiDistrictOption[] = [
  {
    districtId: "karachi_central",
    districtNameEn: "Karachi Central",
    districtNameUr: "کراچی وسطی",
    towns: [
      { id: "gulberg_town", nameEn: "Gulberg Town", nameUr: "گلبرگ ٹاؤن", lat: 24.9356, lng: 67.0812 },
      { id: "liaquatabad_town", nameEn: "Liaquatabad Town", nameUr: "لیاقت آباد ٹاؤن", lat: 24.9123, lng: 67.0456 },
      { id: "nazimabad_town", nameEn: "Nazimabad Town", nameUr: "ناظم آباد ٹاؤن", lat: 24.9234, lng: 67.0234 }
    ]
  },
  {
    districtId: "karachi_east",
    districtNameEn: "Karachi East",
    districtNameUr: "کراچی شرقی",
    towns: [
      { id: "gulshan_e_iqbal_town", nameEn: "Gulshan-e-Iqbal Town", nameUr: "گلشن اقبال ٹاؤن", lat: 24.9231, lng: 67.0881 },
      { id: "jamshed_town", nameEn: "Jamshed Town", nameUr: "جمشید ٹاؤن", lat: 24.8712, lng: 67.0623 },
      { id: "sohrab_goth_town", nameEn: "Sohrab Goth Town", nameUr: "سہراب گوٹھ ٹاؤن", lat: 24.9543, lng: 67.0912 },
      { id: "safoora_town", nameEn: "Safoora Town", nameUr: "صفورا ٹاؤن", lat: 24.9345, lng: 67.1345 },
      { id: "jinnah_town", nameEn: "Jinnah Town", nameUr: "جِنّاح ٹاؤن", lat: 24.9123, lng: 67.1123 }
    ]
  },
  {
    districtId: "karachi_south",
    districtNameEn: "Karachi South",
    districtNameUr: "کراچی جنوبی",
    towns: [
      { id: "saddar_town", nameEn: "Saddar Town", nameUr: "صدر ٹاؤن", lat: 24.8567, lng: 67.0111 },
      { id: "lyari_town", nameEn: "Lyari Town", nameUr: "لیاری ٹاؤن", lat: 24.8678, lng: 66.9890 }
    ]
  },
  {
    districtId: "karachi_west",
    districtNameEn: "Karachi West",
    districtNameUr: "کراچی غربی",
    towns: [
      { id: "orangi_town", nameEn: "Orangi Town", nameUr: "اورنگی ٹاؤن", lat: 24.9576, lng: 66.9897 },
      { id: "mominabad_town", nameEn: "Mominabad Town", nameUr: "مومن آباد ٹاؤن", lat: 24.9654, lng: 66.9681 },
      { id: "manghopir_town", nameEn: "Manghopir Town", nameUr: "منگھوپیر ٹاؤن", lat: 25.0345, lng: 66.9532 }
    ]
  },
  {
    districtId: "korangi",
    districtNameEn: "Korangi",
    districtNameUr: "کورنگی",
    towns: [
      { id: "korangi_town", nameEn: "Korangi Town", nameUr: "کورنگی ٹاؤن", lat: 24.8392, lng: 67.1423 },
      { id: "landhi_town", nameEn: "Landhi Town", nameUr: "لانڈھی ٹاؤن", lat: 24.8489, lng: 67.1812 },
      { id: "shah_faisal_town", nameEn: "Shah Faisal Town", nameUr: "شاہ فیصل ٹاؤن", lat: 24.8765, lng: 67.1543 },
      { id: "model_colony_town", nameEn: "Model Colony Town", nameUr: "ماڈل کالونی ٹاؤن", lat: 24.8912, lng: 67.1723 }
    ]
  },
  {
    districtId: "malir",
    districtNameEn: "Malir",
    districtNameUr: "ملیر",
    towns: [
      { id: "malir_town", nameEn: "Malir Town", nameUr: "ملیر ٹاؤن", lat: 24.8934, lng: 67.2045 },
      { id: "gadap_town", nameEn: "Gadap Town", nameUr: "گڈاپ ٹاؤن", lat: 25.1234, lng: 67.0891 },
      { id: "ibrahim_hyderi_town", nameEn: "Ibrahim Hyderi Town", nameUr: "ابراہیم حیدری ٹاؤن", lat: 24.7834, lng: 67.2345 }
    ]
  },
  {
    districtId: "keamari",
    districtNameEn: "Keamari",
    districtNameUr: "کیماڑی",
    towns: [
      { id: "keamari_town", nameEn: "Keamari Town", nameUr: "کیماڑی ٹاؤن", lat: 24.8234, lng: 66.9745 },
      { id: "baldia_town", nameEn: "Baldia Town", nameUr: "بلدیہ ٹاؤن", lat: 24.9456, lng: 66.9789 },
      { id: "site_town", nameEn: "SITE Town", nameUr: "سائٹ ٹاؤن", lat: 24.9012, lng: 67.0123 }
    ]
  }
];
