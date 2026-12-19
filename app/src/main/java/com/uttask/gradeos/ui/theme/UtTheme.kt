package com.uttask.gradeos.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.R

val UtSansFontFamily = FontFamily(
    Font(R.font.plus_jakarta_sans, FontWeight.Normal),
    Font(R.font.plus_jakarta_sans, FontWeight.Medium),
    Font(R.font.plus_jakarta_sans, FontWeight.SemiBold),
    Font(R.font.plus_jakarta_sans, FontWeight.Bold),
    Font(R.font.plus_jakarta_sans, FontWeight.ExtraBold),
)

val UtMonoFontFamily = FontFamily(
    Font(R.font.jetbrains_mono, FontWeight.Normal),
    Font(R.font.jetbrains_mono, FontWeight.Medium),
    Font(R.font.jetbrains_mono, FontWeight.SemiBold),
    Font(R.font.jetbrains_mono, FontWeight.Bold),
)

object UtColors {
    val Background = Color(0xFF09090B)
    val Sidebar = Color(0xFF0B0D12)
    val Surface = Color(0xFF10131B)
    val SurfaceElevated = Color(0xFF161B26)
    val TrackDark = Color(0xFF1F2430)
    val Border = Color(0x18FFFFFF)
    val BorderStrong = Color(0x28FFFFFF)

    val TextPrimary = Color(0xFFF4F4F5)
    val TextSecondary = Color(0xFFA1A1AA)
    val TextMuted = Color(0xFF71717A)

    val Sky = Color(0xFF38BDF8)
    val SkyContainer = Color(0x240EA5E9)
    val Emerald = Color(0xFF34D399)
    val EmeraldContainer = Color(0x2410B981)
    val Amber = Color(0xFFFBBF24)
    val AmberContainer = Color(0x24F59E0B)
    val Rose = Color(0xFFFB7185)
    val RoseContainer = Color(0x24F43F5E)
    val Violet = Color(0xFFA78BFA)
}

private val UtDarkColorScheme = darkColorScheme(
    primary = UtColors.Sky,
    onPrimary = Color(0xFF082F49),
    primaryContainer = UtColors.SkyContainer,
    onPrimaryContainer = UtColors.Sky,
    secondary = UtColors.Emerald,
    onSecondary = Color(0xFF022C22),
    background = UtColors.Background,
    onBackground = UtColors.TextPrimary,
    surface = UtColors.Surface,
    onSurface = UtColors.TextPrimary,
    surfaceVariant = UtColors.SurfaceElevated,
    onSurfaceVariant = UtColors.TextSecondary,
    error = UtColors.Rose,
    errorContainer = UtColors.RoseContainer,
    outline = UtColors.Border,
)

private val UtTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = UtSansFontFamily,
        fontSize = 20.sp,
        fontWeight = FontWeight.Bold,
        lineHeight = 26.sp,
        color = UtColors.TextPrimary,
    ),
    titleMedium = TextStyle(
        fontFamily = UtSansFontFamily,
        fontSize = 16.sp,
        fontWeight = FontWeight.SemiBold,
        lineHeight = 22.sp,
        color = UtColors.TextPrimary,
    ),
    titleSmall = TextStyle(
        fontFamily = UtSansFontFamily,
        fontSize = 14.sp,
        fontWeight = FontWeight.SemiBold,
        lineHeight = 20.sp,
        color = UtColors.TextPrimary,
    ),
    bodyLarge = TextStyle(
        fontFamily = UtSansFontFamily,
        fontSize = 14.sp,
        fontWeight = FontWeight.Normal,
        lineHeight = 20.sp,
        color = UtColors.TextPrimary,
    ),
    bodyMedium = TextStyle(
        fontFamily = UtSansFontFamily,
        fontSize = 13.sp,
        fontWeight = FontWeight.Normal,
        lineHeight = 19.sp,
        color = UtColors.TextPrimary,
    ),
    bodySmall = TextStyle(
        fontFamily = UtSansFontFamily,
        fontSize = 12.sp,
        fontWeight = FontWeight.Normal,
        lineHeight = 16.sp,
        color = UtColors.TextSecondary,
    ),
    labelSmall = TextStyle(
        fontFamily = UtSansFontFamily,
        fontSize = 11.sp,
        fontWeight = FontWeight.Medium,
        color = UtColors.TextSecondary,
    ),
)

@Composable
fun UtTaskGradeTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = UtDarkColorScheme,
        typography = UtTypography,
        content = content,
    )
}
