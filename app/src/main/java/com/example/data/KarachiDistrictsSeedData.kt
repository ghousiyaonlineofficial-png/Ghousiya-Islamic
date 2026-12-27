package com.example.data

data class KarachiAreaSeed(
    val id: String,
    val nameEn: String,
    val nameUr: String,
    val latitude: Double,
    val longitude: Double
)

object KarachiDistrictsSeedData {
    val districtsAndTowns = listOf(
        // Karachi Central – کراچی وسطی (Gulberg, Liaquatabad, Nazimabad)
        KarachiAreaSeed("karachi_central", "Karachi Central", "کراچی وسطی", 24.9356, 67.0612),
        KarachiAreaSeed("gulberg_town", "Gulberg Town", "گلبرگ ٹاؤن", 24.9356, 67.0812),
        KarachiAreaSeed("liaquatabad_town", "Liaquatabad Town", "لیاقت آباد ٹاؤن", 24.9123, 67.0456),
        KarachiAreaSeed("nazimabad_town", "Nazimabad Town", "ناظم آباد ٹاؤن", 24.9234, 67.0234),

        // Karachi East – کراچی شرقی
        KarachiAreaSeed("karachi_east", "Karachi East", "کراچی شرقی", 24.9056, 67.1012),
        KarachiAreaSeed("gulshan_e_iqbal_town", "Gulshan-e-Iqbal Town", "گلشن اقبال ٹاؤن", 24.9231, 67.0881),
        KarachiAreaSeed("jamshed_town", "Jamshed Town", "جمشید ٹاؤن", 24.8712, 67.0623),
        KarachiAreaSeed("sohrab_goth_town", "Sohrab Goth Town", "سہراب گوٹھ ٹاؤن", 24.9543, 67.0912),
        KarachiAreaSeed("safoora_town", "Safoora Town", "صفورا ٹاؤن", 24.9345, 67.1345),
        KarachiAreaSeed("jinnah_town", "Jinnah Town", "جِنّاح ٹاؤن", 24.9123, 67.1123),

        // Karachi South – کراچی جنوبی
        KarachiAreaSeed("karachi_south", "Karachi South", "کراچی جنوبی", 24.8512, 67.0123),
        KarachiAreaSeed("saddar_town", "Saddar Town", "صدر ٹاؤن", 24.8567, 67.0111),
        KarachiAreaSeed("lyari_town", "Lyari Town", "لیاری ٹاؤن", 24.8678, 66.9890),

        // Karachi West – کراچی غربی
        KarachiAreaSeed("karachi_west", "Karachi West", "کراچی غربی", 24.9384, 66.9745),
        KarachiAreaSeed("orangi_town", "Orangi Town", "اورنگی ٹاؤن", 24.9576, 66.9897),
        KarachiAreaSeed("mominabad_town", "Mominabad Town", "مومن آباد ٹاؤن", 24.9654, 66.9681),
        KarachiAreaSeed("manghopir_town", "Manghopir Town", "منگھوپیر ٹاؤن", 25.0345, 66.9532),

        // Korangi – کورنگی
        KarachiAreaSeed("korangi", "Korangi", "کورنگی", 24.8456, 67.1234),
        KarachiAreaSeed("korangi_town", "Korangi Town", "کورنگی ٹاؤن", 24.8392, 67.1423),
        KarachiAreaSeed("landhi_town", "Landhi Town", "لانڈھی ٹاؤن", 24.8489, 67.1812),
        KarachiAreaSeed("shah_faisal_town", "Shah Faisal Town", "شاہ فیصل ٹاؤن", 24.8765, 67.1543),
        KarachiAreaSeed("model_colony_town", "Model Colony Town", "ماڈل کالونی ٹاؤن", 24.8912, 67.1723),

        // Malir – ملیر
        KarachiAreaSeed("malir", "Malir", "ملیر", 24.8900, 67.2000),
        KarachiAreaSeed("malir_town", "Malir Town", "ملیر ٹاؤن", 24.8934, 67.2045),
        KarachiAreaSeed("gadap_town", "Gadap Town", "گڈاپ ٹاؤن", 25.1234, 67.0891),
        KarachiAreaSeed("ibrahim_hyderi_town", "Ibrahim Hyderi Town", "ابراہیم حیدری ٹاؤن", 24.7834, 67.2345),

        // Keamari – کیماڑی
        KarachiAreaSeed("keamari", "Keamari", "کیماڑی", 24.8345, 66.9812),
        KarachiAreaSeed("keamari_town", "Keamari Town", "کیماڑی ٹاؤن", 24.8234, 66.9745),
        KarachiAreaSeed("baldia_town", "Baldia Town", "بلدیہ ٹاؤن", 24.9456, 66.9789),
        KarachiAreaSeed("site_town", "SITE Town", "سائٹ ٹاؤن", 24.9012, 67.0123)
    )
}
