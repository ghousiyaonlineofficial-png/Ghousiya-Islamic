package com.example.ui.components

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.PrivacyTip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.BrandingSettings

private data class SupportLinkItem(
    val tag: String,
    val icon: ImageVector,
    val label: String,
    val subtitle: String? = null,
    val onClick: () -> Unit
)

@Composable
fun SupportLegalCard(
    branding: BrandingSettings,
    isUrdu: Boolean,
    onOpenAbout: (() -> Unit)? = null,
    onOpenTerms: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val openIntent: (Intent) -> Unit = { intent ->
        runCatching { context.startActivity(intent) }
            .onFailure {
                Toast.makeText(
                    context,
                    if (isUrdu) "مطلوبہ ایپ دستیاب نہیں ہے" else "No app available to handle this action",
                    Toast.LENGTH_SHORT
                ).show()
            }
    }
    val items = buildList {
        if (onOpenAbout != null) {
            add(
                SupportLinkItem(
                    tag = "support_about_in_app_row",
                    icon = Icons.Default.Info,
                    label = if (isUrdu) "ہمارے بارے میں" else "About Us",
                    subtitle = if (isUrdu) "تعارف اور مشن" else "Organization details & mission",
                    onClick = onOpenAbout
                )
            )
        }
        if (onOpenTerms != null) {
            add(
                SupportLinkItem(
                    tag = "support_terms_in_app_row",
                    icon = Icons.Default.Description,
                    label = if (isUrdu) "شرائط و ضوابط" else "Terms & Conditions",
                    subtitle = if (isUrdu) "اصول اور پالیسیاں" else "Usage guidelines & policies",
                    onClick = onOpenTerms
                )
            )
        }
        branding.supportEmail?.trim()?.takeIf { it.contains("@") }?.let { email ->
            add(
                SupportLinkItem(
                    tag = "support_email_row",
                    icon = Icons.Default.Email,
                    label = if (isUrdu) "سپورٹ ای میل" else "Support Email",
                    subtitle = email,
                    onClick = { openIntent(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:$email"))) }
                )
            )
        }
        branding.supportPhone?.trim()?.takeIf { it.isNotEmpty() }?.let { phone ->
            val dialNumber = phone.filter { it.isDigit() || it == '+' }
            if (dialNumber.isNotEmpty()) {
                add(
                    SupportLinkItem(
                        tag = "support_phone_row",
                        icon = Icons.Default.Phone,
                        label = if (isUrdu) "ہیلپ لائن نمبر" else "Support Phone",
                        subtitle = phone,
                        onClick = { openIntent(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$dialNumber"))) }
                    )
                )
            }
        }
        branding.websiteUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("http://") }?.let { url ->
            add(
                SupportLinkItem(
                    tag = "support_website_row",
                    icon = Icons.Default.Language,
                    label = if (isUrdu) "آفیشل ویب سائٹ" else "Official Website",
                    subtitle = url,
                    onClick = { openIntent(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                )
            )
        }
        branding.termsUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("http://") }?.let { url ->
            if (onOpenTerms == null) {
                add(
                    SupportLinkItem(
                        tag = "support_terms_row",
                        icon = Icons.Default.Description,
                        label = if (isUrdu) "شرائط و ضوابط" else "Terms & Conditions",
                        subtitle = url,
                        onClick = { openIntent(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                    )
                )
            }
        }
        branding.privacyUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("http://") }?.let { url ->
            add(
                SupportLinkItem(
                    tag = "support_privacy_row",
                    icon = Icons.Default.PrivacyTip,
                    label = if (isUrdu) "پرائیویسی پالیسی" else "Privacy Policy",
                    subtitle = url,
                    onClick = { openIntent(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                )
            )
        }
    }

    if (items.isEmpty()) return

    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        modifier = modifier
            .fillMaxWidth()
            .testTag("support_legal_card")
    ) {
        Column {
            Text(
                text = if (isUrdu) "رابطہ اور قانونی معلومات" else "Support & Legal",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 6.dp)
            )
            items.forEachIndexed { index, item ->
                if (index > 0) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                }
                Surface(
                    onClick = item.onClick,
                    color = Color.Transparent,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag(item.tag)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = item.icon,
                            contentDescription = item.label,
                            tint = MaterialTheme.colorScheme.primary
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.label,
                                style = MaterialTheme.typography.bodyLarge
                            )
                            item.subtitle?.let { sub ->
                                Text(
                                    text = sub,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}
