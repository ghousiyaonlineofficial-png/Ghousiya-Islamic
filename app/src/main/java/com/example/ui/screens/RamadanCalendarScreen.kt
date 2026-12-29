package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.data.AreaItem
import com.example.data.RamadanCalendar
import com.example.data.UiState
import com.example.ui.components.EmptyStateCard
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.LocalGhousiyaPalette
import com.example.utils.TimeUtils

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RamadanCalendarScreen(
    areasState: UiState<List<AreaItem>>,
    calendarsState: UiState<List<RamadanCalendar>>,
    onBack: () -> Unit
) {
    val strings = LocalAppStrings.current
    val palette = LocalGhousiyaPalette.current
    val calendars = (calendarsState as? UiState.Success)?.data.orEmpty()
    val areas = (areasState as? UiState.Success)?.data.orEmpty()

    val areaChoices = remember(areas, calendars) {
        val fromAreas = areas.map { it.id to it.localizedName(strings.isUrdu) }
        val fromCalendars = calendars.map { it.areaId to it.areaName }
        (fromAreas + fromCalendars).distinctBy { it.first }
    }

    var hasUserSelected by remember { mutableStateOf(false) }
    var selectedAreaId by remember { mutableStateOf("") }
    var dropdownExpanded by remember { mutableStateOf(false) }

    LaunchedEffect(calendars, areaChoices) {
        if (!hasUserSelected) {
            val hasMatchingCalendar = calendars.any { it.areaId == selectedAreaId }
            if (!hasMatchingCalendar) {
                selectedAreaId = calendars.firstOrNull()?.areaId
                    ?: areaChoices.firstOrNull()?.first
                    ?: ""
            }
        } else if (selectedAreaId.isBlank() || areaChoices.none { it.first == selectedAreaId }) {
            selectedAreaId = calendars.firstOrNull()?.areaId
                ?: areaChoices.firstOrNull()?.first
                ?: ""
        }
    }

    val selectedAreaLabel = areaChoices.firstOrNull { it.first == selectedAreaId }?.second ?: ""
    val activeCalendar = remember(calendars, selectedAreaId) {
        calendars.firstOrNull { it.areaId == selectedAreaId }
    }

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.ramadanCalendar, onBack = onBack) }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
        ) {
            // Read-only governance banner
            Surface(color = MaterialTheme.colorScheme.secondaryContainer, modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = strings.ramadanReadOnlyNote,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSecondaryContainer,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                )
            }

            if (areaChoices.isNotEmpty()) {
                ExposedDropdownMenuBox(
                    expanded = dropdownExpanded,
                    onExpandedChange = { dropdownExpanded = !dropdownExpanded },
                    modifier = Modifier.padding(16.dp)
                ) {
                    OutlinedTextField(
                        value = selectedAreaLabel,
                        onValueChange = {},
                        readOnly = true,
                        label = { Text(strings.selectAreaCity) },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = dropdownExpanded) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .menuAnchor(MenuAnchorType.PrimaryNotEditable)
                            .fillMaxWidth()
                    )
                    ExposedDropdownMenu(
                        expanded = dropdownExpanded,
                        onDismissRequest = { dropdownExpanded = false }
                    ) {
                        areaChoices.forEach { (id, label) ->
                            DropdownMenuItem(
                                text = { Text(label) },
                                onClick = {
                                    hasUserSelected = true
                                    selectedAreaId = id
                                    dropdownExpanded = false
                                }
                            )
                        }
                    }
                }
            }

            when (calendarsState) {
                is UiState.Loading -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
                is UiState.Error -> Box(Modifier.padding(16.dp)) {
                    ErrorBanner(message = calendarsState.message)
                }
                is UiState.Success -> {
                    val entries = activeCalendar?.parsedEntries().orEmpty()
                    if (activeCalendar == null || entries.isEmpty()) {
                        Box(modifier = Modifier.padding(16.dp)) {
                            EmptyStateCard(
                                icon = Icons.Default.NightsStay,
                                title = strings.noRamadanCalendar,
                                message = strings.noRamadanCalendarTip
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            item {
                                Surface(
                                    shape = RoundedCornerShape(14.dp),
                                    color = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(strings.dayLabel, style = MaterialTheme.typography.labelLarge, color = Color.White, modifier = Modifier.weight(0.7f))
                                        Text("${activeCalendar.yearHijri} AH", style = MaterialTheme.typography.labelLarge, color = palette.secondaryContainer, modifier = Modifier.weight(1.3f))
                                        Text(strings.sehri, style = MaterialTheme.typography.labelLarge, color = palette.secondaryContainer, modifier = Modifier.weight(1f), textAlign = TextAlign.End)
                                        Text(strings.iftar, style = MaterialTheme.typography.labelLarge, color = Color.White, modifier = Modifier.weight(1f), textAlign = TextAlign.End)
                                    }
                                }
                            }
                            items(entries, key = { it.day }) { row ->
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = MaterialTheme.colorScheme.surface,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Surface(
                                            shape = RoundedCornerShape(8.dp),
                                            color = MaterialTheme.colorScheme.primaryContainer,
                                            modifier = Modifier.weight(0.6f)
                                        ) {
                                            Text(
                                                text = row.day.toString(),
                                                style = MaterialTheme.typography.labelLarge,
                                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                                textAlign = TextAlign.Center,
                                                modifier = Modifier.padding(vertical = 4.dp)
                                            )
                                        }
                                        Text(
                                            text = row.gregorianDate,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier
                                                .weight(1.4f)
                                                .padding(start = 10.dp)
                                        )
                                        Text(
                                            text = TimeUtils.format12Hour(row.sehri),
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.SemiBold,
                                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                                            modifier = Modifier.weight(1f),
                                            textAlign = TextAlign.End
                                        )
                                        Text(
                                            text = TimeUtils.format12Hour(row.iftar),
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.weight(1f),
                                            textAlign = TextAlign.End
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
