package com.example.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Event
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Today
import androidx.compose.material3.Button
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.utils.HijriCalendarUtil
import java.util.Calendar
import java.util.TimeZone
import java.util.concurrent.TimeUnit
import kotlin.math.abs

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HijriCalendarScreen(
    globalOffset: Int,
    personalOffset: Int,
    onChangePersonalOffset: (Int) -> Unit,
    onBack: () -> Unit
) {
    val strings = LocalAppStrings.current
    val ur = strings.isUrdu
    val totalOffset = globalOffset + personalOffset

    val todayCal = remember {
        Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 12)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
    }

    var selectedYear by remember { mutableIntStateOf(todayCal.get(Calendar.YEAR)) }
    var selectedMonth by remember { mutableIntStateOf(todayCal.get(Calendar.MONTH)) }
    var selectedDay by remember { mutableIntStateOf(todayCal.get(Calendar.DAY_OF_MONTH)) }

    var displayYear by remember { mutableIntStateOf(todayCal.get(Calendar.YEAR)) }
    var displayMonth by remember { mutableIntStateOf(todayCal.get(Calendar.MONTH)) }

    // 0 = Gregorian (Esvi), 1 = Hijri
    var pickerMode by remember { mutableIntStateOf(0) }
    var showGregorianDialog by remember { mutableStateOf(false) }

    val selectedCal = remember(selectedYear, selectedMonth, selectedDay) {
        Calendar.getInstance().apply {
            clear()
            set(selectedYear, selectedMonth, selectedDay, 12, 0, 0)
        }
    }
    val selectedHijri = remember(selectedYear, selectedMonth, selectedDay, totalOffset) {
        HijriCalendarUtil.fromGregorian(selectedYear, selectedMonth, selectedDay, totalOffset)
    }
    val dayDiffFromToday = remember(selectedYear, selectedMonth, selectedDay) {
        val diffMs = selectedCal.timeInMillis - todayCal.timeInMillis
        TimeUnit.MILLISECONDS.toDays(diffMs).toInt()
    }
    val isSelectedToday = dayDiffFromToday == 0

    // Draft controls for Hijri selector synced when user picks a date
    var draftHijriDay by remember(selectedHijri) { mutableIntStateOf(selectedHijri.day) }
    var draftHijriMonth by remember(selectedHijri) { mutableIntStateOf(selectedHijri.month) }
    var draftHijriYear by remember(selectedHijri) { mutableIntStateOf(selectedHijri.year) }
    var showHijriMonthMenu by remember { mutableStateOf(false) }
    var showHijriDayMenu by remember { mutableStateOf(false) }

    val cells = remember(displayYear, displayMonth, totalOffset) {
        HijriCalendarUtil.buildMonthGrid(displayYear, displayMonth, totalOffset)
    }
    val currentMonthHijriLabel = remember(cells, ur) {
        val currentMonthCells = cells.filter { it.isCurrentMonth }
        val firstH = currentMonthCells.firstOrNull()?.hijri
        val lastH = currentMonthCells.lastOrNull()?.hijri
        if (firstH != null && lastH != null) {
            if (firstH.month == lastH.month) "${firstH.monthName(ur)} ${firstH.year}"
            else "${firstH.monthName(ur)} / ${lastH.monthName(ur)} ${lastH.year}"
        } else ""
    }

    val jumpToGregorian: (Int, Int, Int) -> Unit = { y, m, d ->
        selectedYear = y
        selectedMonth = m
        selectedDay = d
        displayYear = y
        displayMonth = m
    }

    val maxHijriDayForDraft = HijriCalendarUtil.hijriMonthLength(draftHijriYear, draftHijriMonth)
    if (draftHijriDay > maxHijriDayForDraft) {
        draftHijriDay = maxHijriDayForDraft
    }

    if (showGregorianDialog) {
        val utcInitMillis = remember(selectedYear, selectedMonth, selectedDay) {
            Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
                clear()
                set(selectedYear, selectedMonth, selectedDay, 0, 0, 0)
            }.timeInMillis
        }
        val datePickerState = rememberDatePickerState(initialSelectedDateMillis = utcInitMillis)
        DatePickerDialog(
            onDismissRequest = { showGregorianDialog = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        datePickerState.selectedDateMillis?.let { millis ->
                            val utcCal = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply {
                                timeInMillis = millis
                            }
                            jumpToGregorian(
                                utcCal.get(Calendar.YEAR),
                                utcCal.get(Calendar.MONTH),
                                utcCal.get(Calendar.DAY_OF_MONTH)
                            )
                        }
                        showGregorianDialog = false
                    },
                    modifier = Modifier.testTag("hijri_greg_confirm")
                ) {
                    Text(if (ur) "منتخب کریں" else "Select")
                }
            },
            dismissButton = {
                TextButton(onClick = { showGregorianDialog = false }) {
                    Text(if (ur) "منسوخ" else "Cancel")
                }
            }
        ) {
            DatePicker(state = datePickerState)
        }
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
            // Selected / Today dual banner
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("hijri_selected_banner")
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        val badgeLabel = when {
                            isSelectedToday -> if (ur) "آج کی تاریخ" else "Today"
                            dayDiffFromToday > 0 -> if (ur) "${abs(dayDiffFromToday)} دن بعد" else "${abs(dayDiffFromToday)} day(s) ahead"
                            else -> if (ur) "${abs(dayDiffFromToday)} دن پہلے" else "${abs(dayDiffFromToday)} day(s) ago"
                        }
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = MaterialTheme.colorScheme.secondary.copy(alpha = 0.25f),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.7f))
                        ) {
                            Text(
                                text = badgeLabel,
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                            )
                        }
                        Spacer(Modifier.height(10.dp))
                        AnimatedContent(
                            targetState = selectedHijri.format(ur),
                            transitionSpec = { fadeIn() togetherWith fadeOut() },
                            label = "hijri_banner_text"
                        ) { text ->
                            Text(
                                text = text,
                                style = MaterialTheme.typography.headlineMedium,
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = HijriCalendarUtil.formatGregorianDate(selectedCal, ur),
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.9f),
                            textAlign = TextAlign.Center
                        )
                        if (!isSelectedToday) {
                            Spacer(Modifier.height(10.dp))
                            TextButton(
                                onClick = {
                                    jumpToGregorian(
                                        todayCal.get(Calendar.YEAR),
                                        todayCal.get(Calendar.MONTH),
                                        todayCal.get(Calendar.DAY_OF_MONTH)
                                    )
                                },
                                modifier = Modifier.testTag("hijri_jump_today_btn")
                            ) {
                                Icon(
                                    Icons.Default.Today,
                                    contentDescription = null,
                                    tint = Color.White,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = if (ur) "آج پر واپس جائیں" else "Back to Today",
                                    color = Color.White,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }
            }

            // Dual Date Selector / Converter Card (Esvi & Hijri)
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = if (ur) "تاریخ منتخب کریں (ہجری / عیسوی)" else "Select Date (Hijri / Gregorian)",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.primary,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FilterChip(
                                selected = pickerMode == 0,
                                onClick = { pickerMode = 0 },
                                label = { Text(if (ur) "عیسوی (Gregorian)" else "Gregorian (Esvi)") },
                                leadingIcon = {
                                    Icon(Icons.Default.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                                    .testTag("hijri_mode_gregorian")
                            )
                            FilterChip(
                                selected = pickerMode == 1,
                                onClick = { pickerMode = 1 },
                                label = { Text(if (ur) "ہجری (Hijri)" else "Hijri") },
                                leadingIcon = {
                                    Icon(Icons.Default.Event, contentDescription = null, modifier = Modifier.size(18.dp))
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                                    .testTag("hijri_mode_hijri")
                            )
                        }

                        Spacer(Modifier.height(12.dp))

                        AnimatedContent(
                            targetState = pickerMode,
                            transitionSpec = { fadeIn() togetherWith fadeOut() },
                            label = "date_picker_mode"
                        ) { mode ->
                            if (mode == 0) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Button(
                                        onClick = { showGregorianDialog = true },
                                        modifier = Modifier
                                            .weight(1f)
                                            .heightIn(min = 48.dp)
                                            .testTag("hijri_pick_gregorian_btn")
                                    ) {
                                        Icon(Icons.Default.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text(
                                            text = if (ur) "عیسوی تاریخ چنیں" else "Pick Gregorian Date",
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            jumpToGregorian(
                                                todayCal.get(Calendar.YEAR),
                                                todayCal.get(Calendar.MONTH),
                                                todayCal.get(Calendar.DAY_OF_MONTH)
                                            )
                                        },
                                        modifier = Modifier
                                            .heightIn(min = 48.dp)
                                            .testTag("hijri_today_chip")
                                    ) {
                                        Text(if (ur) "آج" else "Today")
                                    }
                                }
                            } else {
                                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        // Hijri Day Picker
                                        Box(modifier = Modifier.weight(0.75f)) {
                                            OutlinedButton(
                                                onClick = { showHijriDayMenu = true },
                                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .heightIn(min = 48.dp)
                                                    .testTag("hijri_day_dropdown")
                                            ) {
                                                Text("$draftHijriDay", maxLines = 1)
                                                Icon(Icons.Default.KeyboardArrowDown, contentDescription = null, modifier = Modifier.size(18.dp))
                                            }
                                            DropdownMenu(
                                                expanded = showHijriDayMenu,
                                                onDismissRequest = { showHijriDayMenu = false }
                                            ) {
                                                (1..maxHijriDayForDraft).forEach { dayNum ->
                                                    DropdownMenuItem(
                                                        text = { Text(dayNum.toString()) },
                                                        onClick = {
                                                            draftHijriDay = dayNum
                                                            showHijriDayMenu = false
                                                        }
                                                    )
                                                }
                                            }
                                        }

                                        // Hijri Month Picker
                                        Box(modifier = Modifier.weight(1.55f)) {
                                            val monthLabel = if (ur) {
                                                HijriCalendarUtil.MONTHS_UR[draftHijriMonth - 1]
                                            } else {
                                                HijriCalendarUtil.MONTHS_EN[draftHijriMonth - 1]
                                            }
                                            OutlinedButton(
                                                onClick = { showHijriMonthMenu = true },
                                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .heightIn(min = 48.dp)
                                                    .testTag("hijri_month_dropdown")
                                            ) {
                                                Text(
                                                    text = monthLabel,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
                                                    modifier = Modifier.weight(1f, fill = false)
                                                )
                                                Icon(Icons.Default.KeyboardArrowDown, contentDescription = null, modifier = Modifier.size(18.dp))
                                            }
                                            DropdownMenu(
                                                expanded = showHijriMonthMenu,
                                                onDismissRequest = { showHijriMonthMenu = false }
                                            ) {
                                                (1..12).forEach { mIdx ->
                                                    val label = if (ur) HijriCalendarUtil.MONTHS_UR[mIdx - 1] else HijriCalendarUtil.MONTHS_EN[mIdx - 1]
                                                    DropdownMenuItem(
                                                        text = { Text(label) },
                                                        onClick = {
                                                            draftHijriMonth = mIdx
                                                            showHijriMonthMenu = false
                                                        }
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    // Hijri Year Stepper + Apply button
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            IconButton(
                                                onClick = { draftHijriYear = (draftHijriYear - 1).coerceIn(1350, 1500) },
                                                modifier = Modifier.testTag("hijri_year_minus")
                                            ) {
                                                Icon(Icons.Default.Remove, contentDescription = "Previous Hijri year")
                                            }
                                            Text(
                                                text = "$draftHijriYear ${if (ur) "ھ" else "AH"}",
                                                style = MaterialTheme.typography.titleMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                            IconButton(
                                                onClick = { draftHijriYear = (draftHijriYear + 1).coerceIn(1350, 1500) },
                                                modifier = Modifier.testTag("hijri_year_plus")
                                            ) {
                                                Icon(Icons.Default.Add, contentDescription = "Next Hijri year")
                                            }
                                        }
                                        Button(
                                            onClick = {
                                                val converted = HijriCalendarUtil.hijriToGregorian(
                                                    hijriYear = draftHijriYear,
                                                    hijriMonth = draftHijriMonth,
                                                    hijriDay = draftHijriDay,
                                                    totalOffsetDays = totalOffset
                                                )
                                                jumpToGregorian(
                                                    converted.get(Calendar.YEAR),
                                                    converted.get(Calendar.MONTH),
                                                    converted.get(Calendar.DAY_OF_MONTH)
                                                )
                                            },
                                            modifier = Modifier
                                                .heightIn(min = 48.dp)
                                                .testTag("hijri_apply_date_btn")
                                        ) {
                                            Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(18.dp))
                                            Spacer(Modifier.width(6.dp))
                                            Text(if (ur) "تاریخ دکھائیں" else "Go to Date")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Interactive Month navigation & clickable grid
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
                                    text = "${HijriCalendarUtil.gregorianMonthName(displayMonth, ur)} $displayYear",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = currentMonthHijriLabel,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSecondaryContainer,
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

                        val weekLabels = if (ur) HijriCalendarUtil.WEEKDAYS_UR else HijriCalendarUtil.WEEKDAYS_EN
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
                                    val isSelectedCell =
                                        cell.gregorianYear == selectedYear &&
                                            cell.gregorianMonth == selectedMonth &&
                                            cell.gregorianDay == selectedDay
                                    val bg = when {
                                        isSelectedCell -> MaterialTheme.colorScheme.primary
                                        cell.isToday -> MaterialTheme.colorScheme.secondaryContainer
                                        cell.isCurrentMonth -> MaterialTheme.colorScheme.background
                                        else -> Color.Transparent
                                    }
                                    val borderColor = when {
                                        isSelectedCell -> MaterialTheme.colorScheme.secondary
                                        cell.isToday -> MaterialTheme.colorScheme.secondary
                                        else -> Color.Transparent
                                    }
                                    Surface(
                                        shape = RoundedCornerShape(10.dp),
                                        color = bg,
                                        border = BorderStroke(
                                            if (isSelectedCell || cell.isToday) 1.5.dp else 0.dp,
                                            borderColor
                                        ),
                                        modifier = Modifier
                                            .weight(1f)
                                            .heightIn(min = 48.dp)
                                            .aspectRatio(0.92f)
                                            .padding(vertical = 2.dp)
                                            .clip(RoundedCornerShape(10.dp))
                                            .clickable {
                                                jumpToGregorian(
                                                    cell.gregorianYear,
                                                    cell.gregorianMonth,
                                                    cell.gregorianDay
                                                )
                                            }
                                            .testTag("hijri_day_cell")
                                    ) {
                                        Column(
                                            modifier = Modifier.fillMaxSize(),
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            verticalArrangement = Arrangement.Center
                                        ) {
                                            Text(
                                                text = cell.gregorianDay.toString(),
                                                fontSize = 13.sp,
                                                fontWeight = if (isSelectedCell || cell.isToday) FontWeight.Bold else FontWeight.Medium,
                                                color = when {
                                                    isSelectedCell -> Color.White
                                                    cell.isToday -> MaterialTheme.colorScheme.onSecondaryContainer
                                                    cell.isCurrentMonth -> MaterialTheme.colorScheme.onSurface
                                                    else -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f)
                                                }
                                            )
                                            Text(
                                                text = cell.hijri.day.toString(),
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = when {
                                                    isSelectedCell -> Color.White.copy(alpha = 0.9f)
                                                    cell.isToday -> MaterialTheme.colorScheme.primary
                                                    cell.isCurrentMonth -> MaterialTheme.colorScheme.onSecondaryContainer
                                                    else -> MaterialTheme.colorScheme.onSecondaryContainer.copy(alpha = 0.35f)
                                                }
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = if (ur) "کسی بھی تاریخ پر ٹیپ کر کے ہجری اور عیسوی دن دیکھیں۔" else "Tap any day to inspect its Hijri & Gregorian date.",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            // Personal device offset card
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.45f)),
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
                                color = MaterialTheme.colorScheme.primaryContainer,
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text(
                                    text = "${strings.globalOffsetLabel}: ${if (globalOffset >= 0) "+$globalOffset" else globalOffset} ${strings.daysUnit}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onPrimaryContainer,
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
                                    text = if (personalOffset > 0) "+$personalOffset" else "$personalOffset",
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
