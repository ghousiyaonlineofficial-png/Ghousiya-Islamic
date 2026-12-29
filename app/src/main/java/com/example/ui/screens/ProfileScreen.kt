package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Mosque
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PendingActions
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ExposedDropdownMenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import coil.compose.AsyncImage
import com.example.BuildConfig
import com.example.data.AppUpdateSettings
import com.example.data.AreaItem
import com.example.data.BrandingSettings
import com.example.data.LocalUserPrefs
import com.example.data.UiState
import com.example.data.UserProfile
import com.example.data.performSignOut
import com.example.ui.components.isUpdateAvailable
import com.example.ui.components.GhousiyaTopBar
import com.example.ui.components.LanguageToggleChip
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald700
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald900
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold400
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700
import com.example.ui.theme.StatusApprovedBg
import com.example.ui.theme.StatusApprovedFg
import com.example.ui.theme.StatusPendingBg
import com.example.ui.theme.StatusPendingFg
import com.example.ui.theme.StatusRejectedBg
import com.example.ui.theme.StatusRejectedFg
import com.google.firebase.auth.FirebaseUser
import kotlinx.coroutines.launch

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import com.example.ui.components.SmartImage
import com.example.utils.ImageUploadHelper
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.minimumInteractiveComponentSize
import com.example.ui.components.toDriveDownloadUrl

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    firebaseUser: FirebaseUser,
    profileState: UiState<UserProfile?>,
    areasState: UiState<List<AreaItem>>,
    localPrefs: LocalUserPrefs,
    currentLanguage: String,
    branding: BrandingSettings = BrandingSettings(),
    appUpdateSettings: AppUpdateSettings = AppUpdateSettings(),
    allowShareDownload: Boolean = true,
    onTrackDownload: (isApk: Boolean) -> Unit = {},
    onCheckForUpdates: () -> Unit = {},
    onToggleLanguage: () -> Unit,
    onSaveProfile: suspend (String, String?, String?, String?, String, String?, Boolean) -> Result<Unit>,
    onOpenMyRequests: () -> Unit,
    onOpenNotifications: () -> Unit,
    onOpenAbout: () -> Unit = {},
    onOpenTerms: () -> Unit = {},
    onSignedOut: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }
    val strings = LocalAppStrings.current

    val profile = (profileState as? UiState.Success)?.data
    val areas = (areasState as? UiState.Success)?.data.orEmpty()

    var displayName by remember { mutableStateOf(firebaseUser.displayName ?: "") }
    var phone by remember { mutableStateOf("") }
    var selectedAreaId by remember { mutableStateOf<String?>(null) }
    var selectedAreaName by remember { mutableStateOf<String?>(null) }
    var currentPhotoUrl by remember { mutableStateOf<String?>(null) }
    var photoChanged by remember { mutableStateOf(false) }
    var isCompressingPhoto by remember { mutableStateOf(false) }
    var areaDropdownExpanded by remember { mutableStateOf(false) }
    var isSaving by remember { mutableStateOf(false) }

    LaunchedEffect(profile) {
        if (profile != null) {
            displayName = profile.displayName
            phone = profile.phone.orEmpty()
            selectedAreaId = profile.areaId
            selectedAreaName = profile.areaName
            if (!photoChanged) {
                currentPhotoUrl = profile.photoUrl ?: firebaseUser.photoUrl?.toString()
            }
        } else if (!photoChanged && currentPhotoUrl == null) {
            currentPhotoUrl = firebaseUser.photoUrl?.toString()
        }
    }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                isCompressingPhoto = true
                val uploadedUrl = ImageUploadHelper.uploadImage(
                    context = context,
                    uri = uri,
                    maxDimensionPx = 768
                ).getOrNull()
                isCompressingPhoto = false
                if (uploadedUrl != null) {
                    currentPhotoUrl = uploadedUrl
                    photoChanged = true
                } else {
                    Toast.makeText(
                        context,
                        if (strings.isUrdu) "تصویر اپلوڈ کرنے میں مسئلہ آیا" else "Failed to upload photo",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
    }

    val accountStatus = (profile?.status ?: "active").lowercase()
    val statusBadgeColors = when (accountStatus) {
        "suspended" -> StatusRejectedBg to StatusRejectedFg
        "inactive" -> StatusPendingBg to StatusPendingFg
        else -> StatusApprovedBg to StatusApprovedFg
    }
    val statusLabel = when (accountStatus) {
        "suspended" -> strings.statusSuspended
        "inactive" -> strings.statusInactive
        else -> strings.statusActive
    }
    val shortMemberId = remember(firebaseUser.uid) {
        "GI-${firebaseUser.uid.take(8).uppercase()}"
    }
    val selectedAreaDisplay = remember(selectedAreaId, selectedAreaName, areas, strings.isUrdu) {
        val matched = areas.firstOrNull { it.id == selectedAreaId }
        matched?.localizedName(strings.isUrdu) ?: selectedAreaName?.takeIf { it.isNotBlank() }
    }

    Scaffold(
        topBar = { GhousiyaTopBar(title = strings.profileTitle) }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(MaterialTheme.colorScheme.background),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Official Member Identity Card
            item {
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    border = BorderStroke(1.5.dp, Gold500.copy(alpha = 0.75f)),
                    shadowElevation = 6.dp,
                    color = Color.Transparent,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .background(
                                Brush.linearGradient(
                                    colors = listOf(Emerald950, Emerald900, Emerald800, Emerald700)
                                )
                            )
                            .padding(20.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                            // Top official header bar
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(
                                        Icons.Default.Shield,
                                        contentDescription = null,
                                        tint = Gold400,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = strings.officialCardSubtitle,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Gold100,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                Surface(
                                    color = statusBadgeColors.first,
                                    shape = RoundedCornerShape(50)
                                ) {
                                    Text(
                                        text = statusLabel,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = statusBadgeColors.second,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                    )
                                }
                            }

                            // Avatar + Name + Photo Actions + Verified Badges
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(76.dp)
                                        .clip(CircleShape)
                                        .background(Gold100)
                                        .border(2.dp, Gold400, CircleShape)
                                        .clickable {
                                            photoPickerLauncher.launch(
                                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                            )
                                        },
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (isCompressingPhoto) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(26.dp),
                                            color = Emerald800,
                                            strokeWidth = 2.dp
                                        )
                                    } else if (!currentPhotoUrl.isNullOrBlank()) {
                                        SmartImage(
                                            model = currentPhotoUrl,
                                            contentDescription = displayName.ifBlank { strings.memberRoleLabel },
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    } else {
                                        Icon(
                                            Icons.Default.Person,
                                            contentDescription = null,
                                            tint = Emerald800,
                                            modifier = Modifier.size(40.dp)
                                        )
                                    }
                                }

                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = displayName.ifBlank { strings.memberRoleLabel },
                                        style = MaterialTheme.typography.titleLarge,
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = firebaseUser.email.orEmpty(),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = Color.White.copy(alpha = 0.85f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(Modifier.height(6.dp))
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Surface(
                                            color = Gold500.copy(alpha = 0.25f),
                                            shape = RoundedCornerShape(50),
                                            border = BorderStroke(1.dp, Gold400.copy(alpha = 0.45f))
                                        ) {
                                            Row(
                                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                                            ) {
                                                Icon(
                                                    Icons.Default.VerifiedUser,
                                                    contentDescription = null,
                                                    tint = Gold100,
                                                    modifier = Modifier.size(13.dp)
                                                )
                                                Text(
                                                    text = strings.officialMemberBadge,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = Gold100
                                                )
                                            }
                                        }

                                        // Photo change button chip
                                        Surface(
                                            color = Color.White.copy(alpha = 0.18f),
                                            shape = RoundedCornerShape(50),
                                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.3f)),
                                            modifier = Modifier
                                                .minimumInteractiveComponentSize()
                                                .clip(RoundedCornerShape(50))
                                                .clickable {
                                                    photoPickerLauncher.launch(
                                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                                    )
                                                }
                                        ) {
                                            Row(
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(3.dp)
                                            ) {
                                                Icon(
                                                    Icons.Default.CameraAlt,
                                                    contentDescription = strings.changePhoto,
                                                    tint = Gold100,
                                                    modifier = Modifier.size(13.dp)
                                                )
                                                Text(
                                                    text = if (currentPhotoUrl == null) strings.uploadPhoto else strings.changePhoto,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = Gold100
                                                )
                                            }
                                        }

                                        if (!currentPhotoUrl.isNullOrBlank()) {
                                            Surface(
                                                color = StatusRejectedBg.copy(alpha = 0.7f),
                                                shape = RoundedCornerShape(50),
                                                modifier = Modifier
                                                    .minimumInteractiveComponentSize()
                                                    .clip(RoundedCornerShape(50))
                                                    .clickable {
                                                        currentPhotoUrl = null
                                                        photoChanged = true
                                                    }
                                            ) {
                                                Icon(
                                                    Icons.Default.DeleteOutline,
                                                    contentDescription = strings.removePhoto,
                                                    tint = StatusRejectedFg,
                                                    modifier = Modifier
                                                        .padding(horizontal = 6.dp, vertical = 4.dp)
                                                        .size(14.dp)
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            // Official Metadata Summary Strip
                            Surface(
                                color = Color.White.copy(alpha = 0.1f),
                                shape = RoundedCornerShape(14.dp),
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.14f)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    OfficialCardMetric(
                                        label = strings.memberIdLabel,
                                        value = shortMemberId,
                                        monospace = true,
                                        modifier = Modifier.weight(1f)
                                    )
                                    OfficialCardMetric(
                                        label = strings.registeredAreaLabel,
                                        value = selectedAreaDisplay ?: strings.noAreaSelected,
                                        modifier = Modifier.weight(1f)
                                    )
                                    OfficialCardMetric(
                                        label = strings.primaryMasjidLabel,
                                        value = localPrefs.selectedMasjidName.ifBlank { strings.noMasjidSelected },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Official Profile Details Form
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    tonalElevation = 1.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                Icons.Default.Badge,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = strings.personalDetailsSection,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }

                        OutlinedTextField(
                            value = displayName,
                            onValueChange = { displayName = it },
                            label = { Text(strings.displayNameLabel) },
                            leadingIcon = { Icon(Icons.Default.Person, contentDescription = null) },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("profile_name_input")
                        )

                        OutlinedTextField(
                            value = phone,
                            onValueChange = { phone = it },
                            label = { Text(strings.phoneLabel) },
                            leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null) },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("profile_phone_input")
                        )

                        if (areas.isNotEmpty()) {
                            ExposedDropdownMenuBox(
                                expanded = areaDropdownExpanded,
                                onExpandedChange = { areaDropdownExpanded = !areaDropdownExpanded }
                            ) {
                                OutlinedTextField(
                                    value = selectedAreaDisplay ?: strings.noAreaSelected,
                                    onValueChange = {},
                                    readOnly = true,
                                    label = { Text(strings.registeredAreaLabel) },
                                    leadingIcon = { Icon(Icons.Default.LocationOn, contentDescription = null) },
                                    trailingIcon = {
                                        ExposedDropdownMenuDefaults.TrailingIcon(expanded = areaDropdownExpanded)
                                    },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier
                                        .menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable)
                                        .fillMaxWidth()
                                )
                                ExposedDropdownMenu(
                                    expanded = areaDropdownExpanded,
                                    onDismissRequest = { areaDropdownExpanded = false }
                                ) {
                                    DropdownMenuItem(
                                        text = { Text(strings.noAreaSelected) },
                                        onClick = {
                                            selectedAreaId = null
                                            selectedAreaName = null
                                            areaDropdownExpanded = false
                                        }
                                    )
                                    areas.forEach { area ->
                                        DropdownMenuItem(
                                            text = { Text("${area.localizedName(strings.isUrdu)} (${area.city})") },
                                            onClick = {
                                                selectedAreaId = area.id
                                                selectedAreaName = area.nameEn
                                                areaDropdownExpanded = false
                                            }
                                        )
                                    }
                                }
                            }
                        }

                        OutlinedTextField(
                            value = firebaseUser.email.orEmpty(),
                            onValueChange = {},
                            enabled = false,
                            label = { Text("${strings.emailLabel} (${strings.googleVerifiedLabel})") },
                            leadingIcon = { Icon(Icons.Default.Email, contentDescription = null) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )

                        Button(
                            onClick = {
                                if (displayName.trim().isEmpty()) {
                                    Toast.makeText(context, strings.displayNameRequired, Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                isSaving = true
                                scope.launch {
                                    val result = onSaveProfile(
                                        displayName,
                                        phone,
                                        selectedAreaId,
                                        selectedAreaName,
                                        currentLanguage,
                                        currentPhotoUrl,
                                        photoChanged
                                    )
                                    isSaving = false
                                    if (result.isSuccess) {
                                        photoChanged = false
                                        Toast.makeText(context, strings.profileUpdated, Toast.LENGTH_SHORT).show()
                                    } else {
                                        Toast.makeText(
                                            context,
                                            result.exceptionOrNull()?.localizedMessage ?: "Update failed",
                                            Toast.LENGTH_LONG
                                        ).show()
                                    }
                                }
                            },
                            enabled = !isSaving,
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("profile_save_button")
                        ) {
                            if (isSaving) {
                                CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
                            } else {
                                Text(strings.save, style = MaterialTheme.typography.titleMedium)
                            }
                        }
                    }
                }
            }

            // Preferences & Activity Links
            item {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    tonalElevation = 1.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column {
                        Text(
                            text = strings.communitySettingsSection,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(start = 18.dp, end = 18.dp, top = 14.dp, bottom = 6.dp)
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 54.dp)
                                .padding(horizontal = 18.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Language, contentDescription = null, tint = Emerald800)
                                Spacer(Modifier.width(12.dp))
                                Text(strings.languageLabel, style = MaterialTheme.typography.titleMedium)
                            }
                            LanguageToggleChip(onToggle = onToggleLanguage)
                        }
                        HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 56.dp)
                                .clickable(onClick = onOpenMyRequests)
                                .padding(horizontal = 18.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.PendingActions, contentDescription = null, tint = Gold700)
                                Spacer(Modifier.width(12.dp))
                                Text(strings.myRequests, style = MaterialTheme.typography.titleMedium)
                            }
                            Icon(
                                Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 56.dp)
                                .clickable(onClick = onOpenNotifications)
                                .padding(horizontal = 18.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.NotificationsActive, contentDescription = null, tint = Emerald800)
                                Spacer(Modifier.width(12.dp))
                                Column {
                                    Text(strings.notifications, style = MaterialTheme.typography.titleMedium)
                                    if (localPrefs.selectedMasjidName.isNotBlank()) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            Icon(
                                                Icons.Default.Mosque,
                                                contentDescription = null,
                                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                                modifier = Modifier.size(13.dp)
                                            )
                                            Text(
                                                text = localPrefs.selectedMasjidName,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                }
                            }
                            Icon(
                                Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        val apkDownloadUrl = remember(branding.androidApkUrl) {
                            branding.androidApkUrl?.trim()?.let { toDriveDownloadUrl(it) }
                        }
                        val storeUrl = remember(branding.playStoreUrl) {
                            branding.playStoreUrl?.trim()?.takeIf { it.startsWith("https://") }
                        }
                        val downloadUrl = apkDownloadUrl ?: storeUrl
                        val isApkDownload = apkDownloadUrl != null
                        val webUrl = remember(branding.webAppUrl) {
                            branding.webAppUrl?.trim()?.takeIf { it.startsWith("https://") }
                        }
                        if (allowShareDownload && (downloadUrl != null || webUrl != null)) {
                            HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 56.dp)
                                    .clickable {
                                        val lines = buildList {
                                            add(branding.appName?.trim()?.takeIf { it.isNotEmpty() } ?: strings.appTitle)
                                            if (downloadUrl != null) add("Android App: $downloadUrl")
                                            if (webUrl != null) add("Web App: $webUrl")
                                        }
                                        val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                            type = "text/plain"
                                            putExtra(Intent.EXTRA_TEXT, lines.joinToString("\n"))
                                        }
                                        runCatching {
                                            context.startActivity(Intent.createChooser(sendIntent, if (strings.isUrdu) "ایپ لنک شیئر کریں" else "Share App Link"))
                                        }.onFailure {
                                            Toast.makeText(
                                                context,
                                                if (strings.isUrdu) "شیئر نہیں ہو سکا" else "Unable to open share sheet",
                                                Toast.LENGTH_SHORT
                                            ).show()
                                        }
                                    }
                                    .padding(horizontal = 18.dp, vertical = 14.dp)
                                    .testTag("profile_share_app_row"),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Default.Share, contentDescription = null, tint = Emerald800)
                                    Spacer(Modifier.width(12.dp))
                                    Column {
                                        Text(
                                            text = if (strings.isUrdu) "ایپ ڈاؤنلوڈ / شیئر لنک" else "Share / Download App",
                                            style = MaterialTheme.typography.titleMedium
                                        )
                                        Text(
                                            text = downloadUrl ?: webUrl.orEmpty(),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                if (downloadUrl != null) {
                                    IconButton(
                                        onClick = {
                                            onTrackDownload(isApkDownload)
                                            runCatching {
                                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(downloadUrl)))
                                            }.onFailure {
                                                Toast.makeText(
                                                    context,
                                                    if (strings.isUrdu) "ڈاؤنلوڈ لنک نہیں کھل سکا" else "Could not open download link",
                                                    Toast.LENGTH_SHORT
                                                ).show()
                                            }
                                        }
                                    ) {
                                        Icon(
                                            Icons.Default.Download,
                                            contentDescription = if (strings.isUrdu) "ڈاؤنلوڈ" else "Download",
                                            tint = Gold700
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // App Version & Check for Updates row
            item {
                val updateReady = isUpdateAvailable(appUpdateSettings)
                val targetVersion = appUpdateSettings.latestVersionName?.takeIf { it.isNotBlank() }
                    ?: "${appUpdateSettings.latestVersionCode}.0"
                Surface(
                    onClick = {
                        if (updateReady) {
                            onCheckForUpdates()
                        } else {
                            Toast.makeText(
                                context,
                                if (strings.isUrdu) {
                                    "آپ پہلے سے تازہ ترین ورژن v${BuildConfig.VERSION_NAME} استعمال کر رہے ہیں۔"
                                } else {
                                    "You are on the latest version (v${BuildConfig.VERSION_NAME})."
                                },
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    },
                    shape = RoundedCornerShape(16.dp),
                    color = if (updateReady) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                    border = BorderStroke(
                        1.dp,
                        if (updateReady) MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)
                        else MaterialTheme.colorScheme.outline
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("profile_check_update_row")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 18.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Default.SystemUpdate,
                                contentDescription = if (strings.isUrdu) "اپ ڈیٹ چیک کریں" else "Check for Updates",
                                tint = MaterialTheme.colorScheme.primary
                            )
                            Column {
                                Text(
                                    text = if (strings.isUrdu) "ایپ اپ ڈیٹ چیک کریں" else "Check for Updates",
                                    style = MaterialTheme.typography.titleMedium
                                )
                                Text(
                                    text = if (updateReady) {
                                        if (strings.isUrdu) "نیا ورژن v$targetVersion دستیاب ہے"
                                        else "New update v$targetVersion is available"
                                    } else {
                                        if (strings.isUrdu) "موجودہ ورژن v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})"
                                        else "Installed v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})"
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        if (updateReady) {
                            Surface(
                                color = MaterialTheme.colorScheme.primary,
                                shape = RoundedCornerShape(50)
                            ) {
                                Text(
                                    text = if (strings.isUrdu) "نیا" else "NEW",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onPrimary,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            }

            // Super Admin Support & Legal links
            item {
                com.example.ui.components.SupportLegalCard(
                    branding = branding,
                    isUrdu = strings.isUrdu,
                    onOpenAbout = onOpenAbout,
                    onOpenTerms = onOpenTerms
                )
            }

            // Sign Out button (NonCancellable teardown)
            item {
                OutlinedButton(
                    onClick = {
                        performSignOut(
                            credentialManager = credentialManager,
                            scope = scope,
                            onSignOutComplete = onSignedOut
                        )
                    },
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, StatusRejectedFg.copy(alpha = 0.5f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .testTag("sign_out_button")
                ) {
                    Icon(Icons.AutoMirrored.Filled.ExitToApp, contentDescription = strings.signOut, tint = StatusRejectedFg)
                    Spacer(Modifier.width(8.dp))
                    Text(strings.signOut, color = StatusRejectedFg, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }
}

@Composable
private fun OfficialCardMetric(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    monospace: Boolean = false
) {
    Column(modifier = modifier.padding(end = 6.dp)) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = Gold100.copy(alpha = 0.78f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Spacer(Modifier.height(2.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium,
            fontFamily = if (monospace) FontFamily.Monospace else FontFamily.Default,
            fontWeight = FontWeight.SemiBold,
            color = Color.White,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}
