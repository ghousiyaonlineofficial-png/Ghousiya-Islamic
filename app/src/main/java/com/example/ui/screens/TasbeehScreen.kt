package com.example.ui.screens

import android.view.HapticFeedbackConstants
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.TasbeehZikrItem
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald700
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold400
import com.example.ui.theme.Gold500

@Composable
fun TasbeehScreen(
    fallbackCount: Int,
    selectedZikrId: String = "",
    countsByZikr: Map<String, Int> = emptyMap(),
    zikrs: List<TasbeehZikrItem> = emptyList(),
    onSelectZikr: (String) -> Unit = {},
    onIncrement: (String) -> Unit,
    onReset: (String) -> Unit,
    onBack: () -> Unit
) {
    val strings = LocalAppStrings.current
    val view = LocalView.current
    var showResetDialog by remember { mutableStateOf(false) }

    val selectedZikr = remember(zikrs, selectedZikrId) {
        zikrs.firstOrNull { it.id == selectedZikrId } ?: zikrs.firstOrNull()
    }
    val activeZikrId = selectedZikr?.id ?: "default"
    val count = if (selectedZikr != null) {
        countsByZikr[activeZikrId] ?: 0
    } else {
        countsByZikr["default"] ?: fallbackCount
    }

    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.94f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
        label = "tasbeeh_scale"
    )

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.tasbeehCounter, onBack = onBack) }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background)
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            if (zikrs.isNotEmpty()) {
                LazyRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(horizontal = 4.dp)
                ) {
                    itemsIndexed(zikrs, key = { _, item -> item.id }) { idx, z ->
                        FilterChip(
                            selected = z.id == activeZikrId,
                            onClick = { onSelectZikr(z.id) },
                            label = { Text(z.localizedTitle(strings.isUrdu)) },
                            modifier = Modifier.testTag("tasbeeh_zikr_chip_$idx")
                        )
                    }
                }
            } else {
                Spacer(Modifier.height(12.dp))
            }

            // Large clear count display
            Surface(
                shape = RoundedCornerShape(28.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.5.dp, Gold500.copy(alpha = 0.55f)),
                tonalElevation = 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(vertical = 28.dp, horizontal = 16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    if (selectedZikr != null) {
                        Text(
                            text = selectedZikr.arabicText,
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.padding(bottom = 8.dp)
                        )
                        if (selectedZikr.defaultTarget > 0) {
                            Text(
                                text = if (strings.isUrdu) {
                                    "ہدف: ${selectedZikr.defaultTarget}"
                                } else {
                                    "Target: ${selectedZikr.defaultTarget}"
                                },
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(bottom = 4.dp)
                            )
                        }
                    }
                    Text(
                        text = count.toString(),
                        fontSize = 72.sp,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.testTag("tasbeeh_count_text")
                    )
                    if (selectedZikr != null && selectedZikr.defaultTarget > 0 && count >= selectedZikr.defaultTarget) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = if (strings.isUrdu) {
                                "ماشاء اللہ! ہدف (${selectedZikr.defaultTarget}) مکمل ہو گیا۔"
                            } else {
                                "MashaAllah! Target (${selectedZikr.defaultTarget}) completed."
                            },
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold,
                            color = Emerald700,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }

            // Central tap button (only count + reset — strictly no unrelated tasbeeh features)
            Box(
                modifier = Modifier
                    .scale(scale)
                    .size(230.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.radialGradient(
                            colors = listOf(Emerald700, Emerald800, Emerald950)
                        )
                    )
                    .clickable(
                        interactionSource = interactionSource,
                        indication = null
                    ) {
                        view.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                        onIncrement(activeZikrId)
                    }
                    .testTag("tasbeeh_increment_button"),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = CircleShape,
                    color = Color.Transparent,
                    border = BorderStroke(4.dp, Gold400.copy(alpha = 0.85f)),
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(14.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = strings.tasbeehTapLabel,
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }

            // Reset button
            OutlinedButton(
                onClick = { showResetDialog = true },
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.primary),
                modifier = Modifier
                    .height(52.dp)
                    .width(180.dp)
                    .testTag("tasbeeh_reset_button")
            ) {
                Icon(Icons.Default.Refresh, contentDescription = strings.reset)
                Spacer(Modifier.width(8.dp))
                Text(strings.reset, style = MaterialTheme.typography.titleMedium)
            }
        }
    }

    if (showResetDialog) {
        AlertDialog(
            onDismissRequest = { showResetDialog = false },
            title = { Text(strings.resetTasbeehTitle) },
            text = { Text(strings.resetTasbeehMessage) },
            confirmButton = {
                Button(
                    onClick = {
                        onReset(activeZikrId)
                        showResetDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    modifier = Modifier.testTag("tasbeeh_confirm_reset_button")
                ) {
                    Text(strings.confirm)
                }
            },
            dismissButton = {
                TextButton(onClick = { showResetDialog = false }) {
                    Text(strings.cancel)
                }
            }
        )
    }
}
