package com.example.ui.theme

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.example.ui.i18n.AppStrings
import com.example.ui.i18n.LocalAppStrings

data class GhousiyaThemePalette(
    val id: String,
    val nameEn: String,
    val nameUr: String,
    val primary: Color,
    val primaryDark: Color,
    val primaryContainer: Color,
    val onPrimaryContainer: Color,
    val tertiary: Color,
    val secondary: Color,
    val secondaryDark: Color,
    val secondaryContainer: Color,
    val background: Color,
    val surface: Color,
    val surfaceVariant: Color,
    val onSurface: Color,
    val onSurfaceVariant: Color,
    val outline: Color,
    val darkBg: Color,
    val darkSurface: Color,
    val darkSurfaceHigh: Color,
    val cornerMediumDp: Int = 16
)

val GHOUSIYA_THEME_PALETTES: List<GhousiyaThemePalette> = listOf(
    GhousiyaThemePalette(
        id = "emerald_gold",
        nameEn = "Ghousiya Emerald & Gold",
        nameUr = "غوثیہ زمرد اور گولڈ",
        primary = Color(0xFF0A4D3C),
        primaryDark = Color(0xFF126B54),
        primaryContainer = Color(0xFFE3F2ED),
        onPrimaryContainer = Color(0xFF05261E),
        tertiary = Color(0xFF1A7F64),
        secondary = Color(0xFFC9A227),
        secondaryDark = Color(0xFFA88318),
        secondaryContainer = Color(0xFFFAF3DA),
        background = Color(0xFFF4F7F5),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF2F8F5),
        onSurface = Color(0xFF10241E),
        onSurfaceVariant = Color(0xFF4B635B),
        outline = Color(0xFFD7E2DD),
        darkBg = Color(0xFF081410),
        darkSurface = Color(0xFF10211B),
        darkSurfaceHigh = Color(0xFF172E26),
        cornerMediumDp = 14
    ),
    GhousiyaThemePalette(
        id = "madina_green",
        nameEn = "Madina Nabawi Green",
        nameUr = "مدینہ نبوی گرین",
        primary = Color(0xFF125C31),
        primaryDark = Color(0xFF1A7A43),
        primaryContainer = Color(0xFFE1F4E8),
        onPrimaryContainer = Color(0xFF062C16),
        tertiary = Color(0xFF228C4E),
        secondary = Color(0xFFD1A32C),
        secondaryDark = Color(0xFF9C7410),
        secondaryContainer = Color(0xFFFDF5D7),
        background = Color(0xFFF3F9F5),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF1FAF4),
        onSurface = Color(0xFF0E2918),
        onSurfaceVariant = Color(0xFF456852),
        outline = Color(0xFFCFE4D6),
        darkBg = Color(0xFF07160C),
        darkSurface = Color(0xFF0F2416),
        darkSurfaceHigh = Color(0xFF173521),
        cornerMediumDp = 18
    ),
    GhousiyaThemePalette(
        id = "kaaba_obsidian",
        nameEn = "Kaaba Obsidian & Gold",
        nameUr = "کعبہ بلیک اور گولڈ",
        primary = Color(0xFF222228),
        primaryDark = Color(0xFF34343D),
        primaryContainer = Color(0xFFE9E5D8),
        onPrimaryContainer = Color(0xFF0C0C0E),
        tertiary = Color(0xFF484854),
        secondary = Color(0xFFD4AF37),
        secondaryDark = Color(0xFFA67D1B),
        secondaryContainer = Color(0xFFFBF5DF),
        background = Color(0xFFF3F2EE),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF6F4EF),
        onSurface = Color(0xFF151518),
        onSurfaceVariant = Color(0xFF57554D),
        outline = Color(0xFFDEDAD0),
        darkBg = Color(0xFF0C0C0E),
        darkSurface = Color(0xFF16161A),
        darkSurfaceHigh = Color(0xFF222228),
        cornerMediumDp = 12
    ),
    GhousiyaThemePalette(
        id = "andalusia_teal",
        nameEn = "Andalusia Teal & Clay",
        nameUr = "اندلسی ٹیل اور ٹیراکوٹا",
        primary = Color(0xFF11616B),
        primaryDark = Color(0xFF1A7F8C),
        primaryContainer = Color(0xFFDFF2F4),
        onPrimaryContainer = Color(0xFF062E33),
        tertiary = Color(0xFF2196A5),
        secondary = Color(0xFFCB6643),
        secondaryDark = Color(0xFFA54A2D),
        secondaryContainer = Color(0xFFFBECE6),
        background = Color(0xFFF3F7F7),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFEFF9FA),
        onSurface = Color(0xFF10282B),
        onSurfaceVariant = Color(0xFF4A6568),
        outline = Color(0xFFCFE1E3),
        darkBg = Color(0xFF061618),
        darkSurface = Color(0xFF0C2326),
        darkSurfaceHigh = Color(0xFF133338),
        cornerMediumDp = 16
    ),
    GhousiyaThemePalette(
        id = "moroccan_royal",
        nameEn = "Moroccan Royal Blue",
        nameUr = "مغربی شاہی نیلا",
        primary = Color(0xFF1C408C),
        primaryDark = Color(0xFF2857B5),
        primaryContainer = Color(0xFFE3EBFC),
        onPrimaryContainer = Color(0xFF0B1B3D),
        tertiary = Color(0xFF3366CC),
        secondary = Color(0xFFE0A21C),
        secondaryDark = Color(0xFFB87F0E),
        secondaryContainer = Color(0xFFFEF5DC),
        background = Color(0xFFF3F5FB),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF1F5FE),
        onSurface = Color(0xFF101C36),
        onSurfaceVariant = Color(0xFF4B5978),
        outline = Color(0xFFD4DDF0),
        darkBg = Color(0xFF091224),
        darkSurface = Color(0xFF101E3A),
        darkSurfaceHigh = Color(0xFF182C54),
        cornerMediumDp = 16
    ),
    GhousiyaThemePalette(
        id = "desert_sand",
        nameEn = "Desert Sand & Bronze",
        nameUr = "صحرائی ریت اور کانسی",
        primary = Color(0xFF63432D),
        primaryDark = Color(0xFF855B3E),
        primaryContainer = Color(0xFFF2E7DC),
        onPrimaryContainer = Color(0xFF2E1F14),
        tertiary = Color(0xFF9C6E4D),
        secondary = Color(0xFFC2862D),
        secondaryDark = Color(0xFF8F5E16),
        secondaryContainer = Color(0xFFFBF0DE),
        background = Color(0xFFF7F1E8),
        surface = Color(0xFFFFFDF9),
        surfaceVariant = Color(0xFFF9F4EE),
        onSurface = Color(0xFF2B1E15),
        onSurfaceVariant = Color(0xFF6B5748),
        outline = Color(0xFFE3D6C6),
        darkBg = Color(0xFF19110B),
        darkSurface = Color(0xFF261A11),
        darkSurfaceHigh = Color(0xFF352519),
        cornerMediumDp = 18
    ),
    GhousiyaThemePalette(
        id = "ottoman_crimson",
        nameEn = "Ottoman Crimson & Ivory",
        nameUr = "عثمانی سرخ اور گولڈ",
        primary = Color(0xFF781F2F),
        primaryDark = Color(0xFF9C2D41),
        primaryContainer = Color(0xFFF7E4E7),
        onPrimaryContainer = Color(0xFF360D14),
        tertiary = Color(0xFFB53B51),
        secondary = Color(0xFFCEA02C),
        secondaryDark = Color(0xFFA47A16),
        secondaryContainer = Color(0xFFFBF3DA),
        background = Color(0xFFF8F3F4),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFFCF2F4),
        onSurface = Color(0xFF2E1217),
        onSurfaceVariant = Color(0xFF6E4B52),
        outline = Color(0xFFE6D3D6),
        darkBg = Color(0xFF1D080C),
        darkSurface = Color(0xFF2D0E14),
        darkSurfaceHigh = Color(0xFF3E151D),
        cornerMediumDp = 14
    ),
    GhousiyaThemePalette(
        id = "midnight_navy",
        nameEn = "Midnight Crescent Navy",
        nameUr = "ہلالی مڈنائٹ نیوی",
        primary = Color(0xFF17305A),
        primaryDark = Color(0xFF244780),
        primaryContainer = Color(0xFFE2EAF6),
        onPrimaryContainer = Color(0xFF081224),
        tertiary = Color(0xFF305C9E),
        secondary = Color(0xFFCCA53F),
        secondaryDark = Color(0xFF9E7C24),
        secondaryContainer = Color(0xFFFAF4E1),
        background = Color(0xFFF1F4F9),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF1F5FB),
        onSurface = Color(0xFF0E1A2E),
        onSurfaceVariant = Color(0xFF4A5970),
        outline = Color(0xFFD3DCE8),
        darkBg = Color(0xFF070E1C),
        darkSurface = Color(0xFF0E1A30),
        darkSurfaceHigh = Color(0xFF152746),
        cornerMediumDp = 12
    ),
    GhousiyaThemePalette(
        id = "olive_sage",
        nameEn = "Olive Grove Sage",
        nameUr = "زیتون اور ہنی سیج",
        primary = Color(0xFF3F5732),
        primaryDark = Color(0xFF547343),
        primaryContainer = Color(0xFFE6EDE1),
        onPrimaryContainer = Color(0xFF1E2918),
        tertiary = Color(0xFF688C54),
        secondary = Color(0xFFCF9929),
        secondaryDark = Color(0xFFA37319),
        secondaryContainer = Color(0xFFFCF3DD),
        background = Color(0xFFF4F6F1),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF3F7F0),
        onSurface = Color(0xFF1D2619),
        onSurfaceVariant = Color(0xFF53614C),
        outline = Color(0xFFD8E0D3),
        darkBg = Color(0xFF11180D),
        darkSurface = Color(0xFF1A2415),
        darkSurfaceHigh = Color(0xFF24331D),
        cornerMediumDp = 20
    ),
    GhousiyaThemePalette(
        id = "persian_turquoise",
        nameEn = "Persian Turquoise & Cream",
        nameUr = "ایرانی فیروزی اور کریم",
        primary = Color(0xFF0C6B80),
        primaryDark = Color(0xFF128CA6),
        primaryContainer = Color(0xFFDCF3F7),
        onPrimaryContainer = Color(0xFF05333D),
        tertiary = Color(0xFF1FA6C2),
        secondary = Color(0xFFD47C2E),
        secondaryDark = Color(0xFFA85A1C),
        secondaryContainer = Color(0xFFFDF0E2),
        background = Color(0xFFF2F8F9),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFEFFAFD),
        onSurface = Color(0xFF0B2A31),
        onSurfaceVariant = Color(0xFF44676F),
        outline = Color(0xFFCDE3E7),
        darkBg = Color(0xFF05181D),
        darkSurface = Color(0xFF0A272E),
        darkSurfaceHigh = Color(0xFF103842),
        cornerMediumDp = 18
    ),
    GhousiyaThemePalette(
        id = "minimal_slate",
        nameEn = "Executive Slate & Emerald",
        nameUr = "ایگزیکٹو سلیٹ اور ایمرلڈ",
        primary = Color(0xFF334155),
        primaryDark = Color(0xFF475569),
        primaryContainer = Color(0xFFE2E8F0),
        onPrimaryContainer = Color(0xFF0F172A),
        tertiary = Color(0xFF059669),
        secondary = Color(0xFF10B981),
        secondaryDark = Color(0xFF047857),
        secondaryContainer = Color(0xFFD1FAE5),
        background = Color(0xFFF8FAFC),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF1F5F9),
        onSurface = Color(0xFF0F172A),
        onSurfaceVariant = Color(0xFF475569),
        outline = Color(0xFFE2E8F0),
        darkBg = Color(0xFF0F172A),
        darkSurface = Color(0xFF1E293B),
        darkSurfaceHigh = Color(0xFF334155),
        cornerMediumDp = 10
    ),
    GhousiyaThemePalette(
        id = "plum_pearl",
        nameEn = "Imperial Plum & Pearl",
        nameUr = "شاہی پلم اور پرل",
        primary = Color(0xFF572863),
        primaryDark = Color(0xFF753985),
        primaryContainer = Color(0xFFF1E6F4),
        onPrimaryContainer = Color(0xFF28112D),
        tertiary = Color(0xFF934BA6),
        secondary = Color(0xFFCF8692),
        secondaryDark = Color(0xFFA5646F),
        secondaryContainer = Color(0xFFFBF0F2),
        background = Color(0xFFF7F4F8),
        surface = Color(0xFFFFFFFF),
        surfaceVariant = Color(0xFFF8F2FA),
        onSurface = Color(0xFF241128),
        onSurfaceVariant = Color(0xFF624B69),
        outline = Color(0xFFE1D5E6),
        darkBg = Color(0xFF180A1C),
        darkSurface = Color(0xFF25112B),
        darkSurfaceHigh = Color(0xFF35193D),
        cornerMediumDp = 18
    )
)

fun getGhousiyaThemePalette(templateId: String?): GhousiyaThemePalette =
    GHOUSIYA_THEME_PALETTES.firstOrNull { it.id == templateId } ?: GHOUSIYA_THEME_PALETTES.first()

val LocalGhousiyaPalette = staticCompositionLocalOf { GHOUSIYA_THEME_PALETTES.first() }

private fun buildLightScheme(p: GhousiyaThemePalette): ColorScheme = lightColorScheme(
    primary = p.primary,
    onPrimary = PureWhite,
    primaryContainer = p.primaryContainer,
    onPrimaryContainer = p.onPrimaryContainer,
    secondary = p.secondary,
    onSecondary = p.onPrimaryContainer,
    secondaryContainer = p.secondaryContainer,
    onSecondaryContainer = p.secondaryDark,
    tertiary = p.tertiary,
    onTertiary = PureWhite,
    background = p.background,
    onBackground = p.onSurface,
    surface = p.surface,
    onSurface = p.onSurface,
    surfaceVariant = p.surfaceVariant,
    onSurfaceVariant = p.onSurfaceVariant,
    outline = p.outline,
    error = ErrorRed,
    onError = PureWhite
)

private fun buildDarkScheme(p: GhousiyaThemePalette): ColorScheme = darkColorScheme(
    primary = p.tertiary,
    onPrimary = PureWhite,
    primaryContainer = p.primary,
    onPrimaryContainer = p.primaryContainer,
    secondary = p.secondary,
    onSecondary = p.onPrimaryContainer,
    secondaryContainer = p.secondaryDark,
    onSecondaryContainer = p.secondaryContainer,
    tertiary = p.primaryDark,
    onTertiary = PureWhite,
    background = p.darkBg,
    onBackground = DarkOnSurface,
    surface = p.darkSurface,
    onSurface = DarkOnSurface,
    surfaceVariant = p.darkSurfaceHigh,
    onSurfaceVariant = DarkOnSurfaceMuted,
    outline = DarkOutline,
    error = Color(0xFFF2B8B5),
    onError = Color(0xFF601410)
)

@Composable
fun GhousiyaIslamicTheme(
    isUrdu: Boolean = false,
    darkTheme: Boolean = isSystemInDarkTheme(),
    templateId: String? = null,
    content: @Composable () -> Unit
) {
    val palette = remember(templateId) { getGhousiyaThemePalette(templateId) }
    val targetScheme = remember(palette, darkTheme) {
        if (darkTheme) buildDarkScheme(palette) else buildLightScheme(palette)
    }
    val animSpec = remember { tween<Color>(durationMillis = 420) }
    val animPrimary by animateColorAsState(targetScheme.primary, animSpec, label = "theme_primary")
    val animPrimaryContainer by animateColorAsState(targetScheme.primaryContainer, animSpec, label = "theme_primary_container")
    val animOnPrimaryContainer by animateColorAsState(targetScheme.onPrimaryContainer, animSpec, label = "theme_on_primary_container")
    val animSecondary by animateColorAsState(targetScheme.secondary, animSpec, label = "theme_secondary")
    val animSecondaryContainer by animateColorAsState(targetScheme.secondaryContainer, animSpec, label = "theme_secondary_container")
    val animOnSecondaryContainer by animateColorAsState(targetScheme.onSecondaryContainer, animSpec, label = "theme_on_secondary_container")
    val animTertiary by animateColorAsState(targetScheme.tertiary, animSpec, label = "theme_tertiary")
    val animBackground by animateColorAsState(targetScheme.background, animSpec, label = "theme_bg")
    val animSurface by animateColorAsState(targetScheme.surface, animSpec, label = "theme_surface")
    val animSurfaceVariant by animateColorAsState(targetScheme.surfaceVariant, animSpec, label = "theme_surface_variant")
    val animOnSurface by animateColorAsState(targetScheme.onSurface, animSpec, label = "theme_on_surface")
    val animOnSurfaceVariant by animateColorAsState(targetScheme.onSurfaceVariant, animSpec, label = "theme_on_surface_variant")
    val animOutline by animateColorAsState(targetScheme.outline, animSpec, label = "theme_outline")

    val colorScheme = targetScheme.copy(
        primary = animPrimary,
        primaryContainer = animPrimaryContainer,
        onPrimaryContainer = animOnPrimaryContainer,
        secondary = animSecondary,
        secondaryContainer = animSecondaryContainer,
        onSecondaryContainer = animOnSecondaryContainer,
        tertiary = animTertiary,
        background = animBackground,
        onBackground = animOnSurface,
        surface = animSurface,
        onSurface = animOnSurface,
        surfaceVariant = animSurfaceVariant,
        onSurfaceVariant = animOnSurfaceVariant,
        outline = animOutline
    )
    val shapes = remember(palette.cornerMediumDp) {
        val m = palette.cornerMediumDp
        Shapes(
            small = RoundedCornerShape((m - 6).coerceAtLeast(6).dp),
            medium = RoundedCornerShape(m.dp),
            large = RoundedCornerShape((m + 6).dp),
            extraLarge = RoundedCornerShape((m + 12).dp)
        )
    }
    val typography = buildAppTypography(isUrdu = isUrdu)
    val layoutDirection = if (isUrdu) LayoutDirection.Rtl else LayoutDirection.Ltr
    val strings = if (isUrdu) AppStrings.Urdu else AppStrings.English

    CompositionLocalProvider(
        LocalLayoutDirection provides layoutDirection,
        LocalAppStrings provides strings,
        LocalGhousiyaPalette provides palette
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = typography,
            shapes = shapes,
            content = content
        )
    }
}
