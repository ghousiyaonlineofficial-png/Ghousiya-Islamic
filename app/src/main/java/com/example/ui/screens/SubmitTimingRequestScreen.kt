package com.example.ui.screens

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.Masjid
import com.example.ui.components.ErrorBanner
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold700
import com.example.utils.TimeUtils
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubmitTimingRequestScreen(
    masjid: Masjid,
    isAccountSuspended: Boolean = false,
    isPaused: Boolean = false,
    onSubmit: suspend (
        masjid: Masjid, fajr: String, zuhr: String, asr: String,
        maghrib: String, isha: String, jummah: String?
    ) -> Result<String>,
    onSubmitted: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val strings = LocalAppStrings.current

    var fajr by remember { mutableStateOf(masjid.fajr) }
    var zuhr by remember { mutableStateOf(masjid.zuhr) }
    var asr by remember { mutableStateOf(masjid.asr) }
    var maghrib by remember { mutableStateOf(masjid.maghrib) }
    var isha by remember { mutableStateOf(masjid.isha) }
    var jummah by remember { mutableStateOf(masjid.jummah.orEmpty()) }

    var activePickerField by remember { mutableStateOf<String?>(null) }
    var isSubmitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.requestTimingChange, onBack = onBack) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Text(
                    text = masjid.name,
                    style = MaterialTheme.typography.headlineSmall,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "${masjid.areaName} • ${masjid.address}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            item {
                Surface(color = Gold100, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = strings.pendingApprovalNotice,
                        style = MaterialTheme.typography.bodySmall,
                        color = Gold700,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }

            if (isPaused) {
                item {
                    ErrorBanner(
                        message = if (strings.isUrdu) {
                            "نماز کے اوقات کی تبدیلی کی درخواستیں فی الحال بند ہیں۔"
                        } else {
                            "Timing change requests are temporarily paused."
                        }
                    )
                }
            }

            if (isAccountSuspended) {
                item {
                    ErrorBanner(
                        message = if (strings.isUrdu) {
                            "آپ کا اکاؤنٹ فی الحال معطل ہے۔ آپ اوقات کی تبدیلی کی درخواست نہیں بھیج سکتے۔"
                        } else {
                            "Your account is currently suspended. Timing change requests are disabled."
                        }
                    )
                }
            }

            if (errorMsg != null) {
                item { ErrorBanner(message = errorMsg!!) }
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        TimePickerFieldButton(strings.fajr, fajr, Modifier.weight(1f)) { activePickerField = "fajr" }
                        TimePickerFieldButton(strings.zuhr, zuhr, Modifier.weight(1f)) { activePickerField = "zuhr" }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        TimePickerFieldButton(strings.asr, asr, Modifier.weight(1f)) { activePickerField = "asr" }
                        TimePickerFieldButton(strings.maghrib, maghrib, Modifier.weight(1f)) { activePickerField = "maghrib" }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        TimePickerFieldButton(strings.isha, isha, Modifier.weight(1f)) { activePickerField = "isha" }
                        TimePickerFieldButton(strings.jummah, jummah, Modifier.weight(1f)) { activePickerField = "jummah" }
                    }
                }
            }

            item {
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        errorMsg = null
                        isSubmitting = true
                        scope.launch {
                            val result = onSubmit(masjid, fajr, zuhr, asr, maghrib, isha, jummah.ifBlank { null })
                            isSubmitting = false
                            if (result.isSuccess) {
                                Toast.makeText(context, strings.submissionSentSuccess, Toast.LENGTH_LONG).show()
                                onSubmitted()
                            } else {
                                errorMsg = result.exceptionOrNull()?.localizedMessage
                                    ?: if (strings.isUrdu) "درخواست جمع نہیں ہو سکی۔" else "Failed to submit request."
                            }
                        }
                    },
                    enabled = !isSubmitting && !isAccountSuspended && !isPaused,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(54.dp)
                        .testTag("submit_timing_request_button")
                ) {
                    if (isSubmitting) CircularProgressIndicator(Modifier.size(22.dp), color = Color.White, strokeWidth = 2.dp)
                    else Text(strings.submitForApproval, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }

    if (activePickerField != null) {
        val currentVal = when (activePickerField) {
            "fajr" -> fajr
            "zuhr" -> zuhr
            "asr" -> asr
            "maghrib" -> maghrib
            "isha" -> isha
            else -> jummah
        }
        val (initH, initM) = TimeUtils.parseHourMinute(currentVal) ?: (13 to 0)
        val pickerState = rememberTimePickerState(initialHour = initH, initialMinute = initM)

        AlertDialog(
            onDismissRequest = { activePickerField = null },
            title = { Text(strings.prayerName(activePickerField ?: "")) },
            text = { TimePicker(state = pickerState) },
            confirmButton = {
                Button(onClick = {
                    val formatted = TimeUtils.formatHHmm(pickerState.hour, pickerState.minute)
                    when (activePickerField) {
                        "fajr" -> fajr = formatted
                        "zuhr" -> zuhr = formatted
                        "asr" -> asr = formatted
                        "maghrib" -> maghrib = formatted
                        "isha" -> isha = formatted
                        "jummah" -> jummah = formatted
                    }
                    activePickerField = null
                }) { Text(strings.confirm) }
            },
            dismissButton = {
                TextButton(onClick = { activePickerField = null }) { Text(strings.cancel) }
            }
        )
    }
}
