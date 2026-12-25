package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700
import com.example.utils.HijriCalendarUtil
import java.util.Calendar

@Composable
fun HijriCalendarScreen(
    globalOffset: Int,
    personalOffset: Int,
    onChangePersonalOffset: (Int) -> Unit,
    onBack: () -> Unit
) {
    val strings = LocalAppStrings.current
    val now = remember { Calendar.getInstance() }
    var displayYear by remember { mutableStateOf(now.get(Calendar.YEAR)) }
    var displayMonth by remember { mutableStateOf(now.get(Calendar.MONTH)) }

    val totalOffset = globalOffset + personalOffset
    val todayHijri = remember(totalOffset) {
        HijriCalendarUtil.todayHijri(globalOffset, personalOffset)
    }
    val cells = remember(displayYear, displayMonth, totalOffset) {
        HijriCalendarUtil.buildMonthGrid(displayYear, displayMonth, totalOffset)
    }
    val currentMonthHijriLabel = remember(cells, strings.isUrdu) {
        val currentMonthCells = cells.filter { it.isCurrentMonth }
        val firstH = currentMonthCells.firstOrNull()?.hijri
        val lastH = currentMonthCells.lastOrNull()?.hijri
        if (firstH != null && lastH != null) {
            if (firstH.month == lastH.month) "${firstH.monthName(strings.isUrdu)} ${firstH.year}"
            else "${firstH.monthName(strings.isUrdu)} / ${lastH.monthName(strings.isUrdu)} ${lastH.year}"
        } else ""
    }

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.hijriCalendar, onBack = onBack) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Today Hijri banner
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Emerald800,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = todayHijri.format(strings.isUrdu),
                            style = MaterialTheme.typography.headlineMedium,
                            color = Color.White
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = HijriCalendarUtil.formatGregorianDate(now, strings.isUrdu),
                            style = MaterialTheme.typography.bodyMedium,
                            color = Gold100
                        )
                    }
                }
            }

            // Month navigation & grid
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            IconButton(
                                onClick = {
                                    if (displayMonth == 0) {
                                        displayMonth = 11; displayYear -= 1
                                    } else displayMonth -= 1
                                },
                                modifier = Modifier.testTag("hijri_prev_month")
                            ) {
                                Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, contentDescription = "Previous month")
                            }
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(
                                    text = "${HijriCalendarUtil.gregorianMonthName(displayMonth, strings.isUrdu)} $displayYear",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = currentMonthHijriLabel,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Gold700,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                            IconButton(
                                onClick = {
                                    if (displayMonth == 11) {
                                        displayMonth = 0; displayYear += 1
                                    } else displayMonth += 1
                                },
                                modifier = Modifier.testTag("hijri_next_month")
                            ) {
                                Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = "Next month")
                            }
                        }

                        Spacer(Modifier.height(8.dp))

                        val weekLabels = if (strings.isUrdu) HijriCalendarUtil.WEEKDAYS_UR else HijriCalendarUtil.WEEKDAYS_EN
                        Row(modifier = Modifier.fillMaxWidth()) {
                            weekLabels.forEach { label ->
                                Text(
                                    text = label.take(3),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }

                        Spacer(Modifier.height(6.dp))

                        cells.chunked(7).forEach { week ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(3.dp)
                            ) {
                                week.forEach { cell ->
                                    val bg = when {
                                        cell.isToday -> Emerald800
                                        cell.isCurrentMonth -> MaterialTheme.colorScheme.background
                                        else -> Color.Transparent
                                    }
                                    val borderColor = if (cell.isToday) Gold500 else Color.Transparent
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = bg,
                                        border = BorderStroke(if (cell.isToday) 1.5.dp else 0.dp, borderColor),
                                        modifier = Modifier
                                            .weight(1f)
                                            .aspectRatio(0.95f)
                                            .padding(vertical = 2.dp)
                                    ) {
                                        Column(
                                            modifier = Modifier.fillMaxSize(),
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            verticalArrangement = Arrangement.Center
                                        ) {
                                            Text(
                                                text = cell.gregorianDay.toString(),
                                                fontSize = 13.sp,
                                                fontWeight = if (cell.isToday) FontWeight.Bold else FontWeight.Medium,
                                                color = when {
                                                    cell.isToday -> Color.White
                                                    cell.isCurrentMonth -> MaterialTheme.colorScheme.onSurface
                                                    else -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f)
                                                }
                                            )
                                            Text(
                                                text = cell.hijri.day.toString(),
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = when {
                                                    cell.isToday -> Gold100
                                                    cell.isCurrentMonth -> Gold700
                                                    else -> Gold700.copy(alpha = 0.35f)
                                                }
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Personal device offset card
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, Gold500.copy(alpha = 0.4f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Text(
                            text = strings.personalAdjustment,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = strings.personalAdjustmentNote,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(14.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Surface(
                                color = Emerald100,
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text(
                                    text = "${strings.globalOffsetLabel}: ${if (globalOffset >= 0) "+$globalOffset" else globalOffset} ${strings.daysUnit}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = Emerald800,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                IconButton(
                                    onClick = { onChangePersonalOffset((personalOffset - 1).coerceIn(-2, 2)) },
                                    enabled = personalOffset > -2,
                                    modifier = Modifier.testTag("hijri_offset_minus")
                                ) {
                                    Icon(Icons.Default.Remove, contentDescription = "Decrease offset")
                                }
                                Text(
                                    text = "${if (personalOffset > 0) "+$personalOffset" else personalOffset}",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                IconButton(
                                    onClick = { onChangePersonalOffset((personalOffset + 1).coerceIn(-2, 2)) },
                                    enabled = personalOffset < 2,
                                    modifier = Modifier.testTag("hijri_offset_plus")
                                ) {
                                    Icon(Icons.Default.Add, contentDescription = "Increase offset")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
