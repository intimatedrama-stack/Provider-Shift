package app.shift.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val ShiftBg = Color(0xFFFCFCFC)
val ShiftInk = Color(0xFF141414)
val ShiftAccent = Color(0xFF2778C1)
val ShiftMuted = Color(0xBD141414)
val ShiftFill = Color(0x14141414)
val ShiftLine = Color(0x1F141414)
val ShiftDanger = Color(0xFFB42318)

private val shiftType = Typography(
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 22.sp,
        color = ShiftInk,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = ShiftInk,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        color = ShiftInk,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        color = ShiftInk,
    ),
)

@Composable
fun ShiftTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            background = ShiftBg,
            surface = ShiftBg,
            primary = ShiftAccent,
            onBackground = ShiftInk,
            onSurface = ShiftInk,
            onPrimary = Color.White,
        ),
        typography = shiftType,
        content = content,
    )
}
