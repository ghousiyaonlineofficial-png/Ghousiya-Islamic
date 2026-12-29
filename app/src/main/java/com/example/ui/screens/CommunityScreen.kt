package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Forum
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.PushPin
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.Community
import com.example.data.CommunityGroup
import com.example.data.CommunityMessage
import com.example.data.UiState
import com.example.ui.components.SmartImage
import com.example.ui.i18n.LocalAppStrings
import com.example.ui.theme.Emerald100
import com.example.ui.theme.Emerald800
import com.example.ui.theme.Emerald900
import com.example.ui.theme.Emerald950
import com.example.ui.theme.Gold100
import com.example.ui.theme.Gold400
import com.example.ui.theme.Gold500
import com.example.ui.theme.Gold700
import com.example.utils.ImageUploadHelper
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val ChatWallpaper = Color(0xFFEDE6DA)
private val SentBubbleGreen = Color(0xFFD7F5D3)

@Composable
fun CommunityScreen(
    communitiesState: UiState<List<Community>>,
    groupsState: UiState<List<CommunityGroup>>,
    currentUserId: String?,
    currentUserName: String,
    currentUserPhotoUrl: String?,
    isAccountSuspended: Boolean = false,
    isSuperAdmin: Boolean = false,
    maintenanceMode: Boolean = false,
    observeMessages: (String) -> Flow<List<CommunityMessage>>,
    onSendMessage: suspend (Community, CommunityGroup, String, String?, String, String?) -> Result<Unit>,
    onTogglePin: suspend (String, Boolean) -> Result<Unit>,
    onDeleteMessage: suspend (String) -> Result<Unit>,
    onSetAdminsOnly: suspend (String, Boolean) -> Result<Unit>,
    onCreateGroup: suspend (Community, String, String?, String) -> Result<Unit>,
    onRequireLogin: (String) -> Unit,
    onBack: () -> Unit
) {
    val strings = LocalAppStrings.current
    val isUrdu = strings.isUrdu
    val scope = rememberCoroutineScope()

    var selectedCommunityId by remember { mutableStateOf<String?>(null) }
    var activeGroupId by remember { mutableStateOf<String?>(null) }
    var createGroupTarget by remember { mutableStateOf<Community?>(null) }

    val communities = (communitiesState as? UiState.Success)?.data.orEmpty()
    val groups = (groupsState as? UiState.Success)?.data.orEmpty()
    val activeGroup = groups.firstOrNull { it.id == activeGroupId }
    val activeCommunity = activeGroup?.let { g -> communities.firstOrNull { it.id == g.communityId } }

    LaunchedEffect(activeGroupId, activeGroup, activeCommunity) {
        if (activeGroupId != null && (activeGroup == null || activeCommunity == null)) {
            activeGroupId = null
        }
    }

    if (activeGroup != null && activeCommunity != null) {
        BackHandler { activeGroupId = null }
        CommunityChatView(
            community = activeCommunity,
            group = activeGroup,
            currentUserId = currentUserId,
            currentUserName = currentUserName,
            currentUserPhotoUrl = currentUserPhotoUrl,
            isAccountSuspended = isAccountSuspended,
            isSuperAdmin = isSuperAdmin,
            maintenanceMode = maintenanceMode,
            isUrdu = isUrdu,
            observeMessages = observeMessages,
            onSendMessage = onSendMessage,
            onTogglePin = onTogglePin,
            onDeleteMessage = onDeleteMessage,
            onSetAdminsOnly = onSetAdminsOnly,
            onRequireLogin = onRequireLogin,
            onBack = { activeGroupId = null }
        )
        return
    }

    BackHandler(onBack = onBack)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // WhatsApp-style Community Header
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.horizontalGradient(listOf(MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.onPrimaryContainer))
                )
                .statusBarsPadding()
                .padding(horizontal = 8.dp, vertical = 10.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier.testTag("community_back_button")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = strings.back,
                        tint = Color.White
                    )
                }
                Spacer(Modifier.width(4.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isUrdu) "غوثیہ کمیونٹی" else "Ghousiya Community",
                        style = MaterialTheme.typography.titleLarge,
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = if (isUrdu) "سرکاری اعلانات اور گروپ چیٹ" else "Announcements & group chats",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.82f)
                    )
                }
            }
        }

        when (communitiesState) {
            is UiState.Loading -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                }
            }

            is UiState.Error -> {
                Box(modifier = Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                    Text(
                        text = communitiesState.message,
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
            }

            is UiState.Success -> {
                if (communities.isEmpty()) {
                    Box(modifier = Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(72.dp)
                                    .background(MaterialTheme.colorScheme.primaryContainer, CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Groups,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.size(36.dp)
                                )
                            }
                            Text(
                                text = if (isUrdu) "ابھی کوئی کمیونٹی نہیں بنی" else "No Communities Yet",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = if (isUrdu) "سپر ایڈمن کی جانب سے نئی کمیونٹی اور گروپس جلد یہاں نظر آئیں گے۔"
                                else "Communities and groups created by Super Admin will appear here live.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp),
                        modifier = Modifier.fillMaxSize()
                    ) {
                        items(items = communities, key = { it.id }) { community ->
                            val commGroups = groups.filter { it.communityId == community.id }
                            val isCommAdmin = isSuperAdmin || (!currentUserId.isNullOrBlank() && currentUserId in community.adminUids)
                            val isExpanded = selectedCommunityId == null || selectedCommunityId == community.id

                            Surface(
                                shape = RoundedCornerShape(18.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                                tonalElevation = 2.dp,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column {
                                    // Community header card
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable {
                                                selectedCommunityId = if (selectedCommunityId == community.id) null else community.id
                                            }
                                            .padding(14.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        if (!community.iconUrl.isNullOrBlank()) {
                                            SmartImage(
                                                model = community.iconUrl,
                                                contentDescription = community.name,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier
                                                    .size(50.dp)
                                                    .clip(RoundedCornerShape(14.dp))
                                            )
                                        } else {
                                            Box(
                                                modifier = Modifier
                                                    .size(50.dp)
                                                    .background(MaterialTheme.colorScheme.primary, RoundedCornerShape(14.dp)),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Default.Groups,
                                                    contentDescription = community.name,
                                                    tint = MaterialTheme.colorScheme.secondary,
                                                    modifier = Modifier.size(28.dp)
                                                )
                                            }
                                        }
                                        Column(modifier = Modifier.weight(1f)) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Text(
                                                    text = community.name,
                                                    style = MaterialTheme.typography.titleMedium,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                if (isCommAdmin) {
                                                    Surface(
                                                        color = MaterialTheme.colorScheme.secondaryContainer,
                                                        shape = RoundedCornerShape(50)
                                                    ) {
                                                        Row(
                                                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                                                            verticalAlignment = Alignment.CenterVertically,
                                                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                                                        ) {
                                                            Icon(
                                                                imageVector = Icons.Default.VerifiedUser,
                                                                contentDescription = null,
                                                                tint = MaterialTheme.colorScheme.secondary,
                                                                modifier = Modifier.size(11.dp)
                                                            )
                                                            Text(
                                                                text = "ADMIN",
                                                                style = MaterialTheme.typography.labelSmall,
                                                                color = MaterialTheme.colorScheme.secondary,
                                                                fontWeight = FontWeight.Bold
                                                            )
                                                        }
                                                    }
                                                }
                                            }
                                            if (!community.description.isNullOrBlank()) {
                                                Text(
                                                    text = community.description,
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                        if (isCommAdmin && !isAccountSuspended && (!maintenanceMode || isSuperAdmin)) {
                                            IconButton(
                                                onClick = { createGroupTarget = community },
                                                modifier = Modifier.testTag("community_add_group_button")
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Default.Add,
                                                    contentDescription = if (isUrdu) "نیا گروپ" else "New group",
                                                    tint = MaterialTheme.colorScheme.primary
                                                )
                                            }
                                        }
                                    }

                                    if (isExpanded) {
                                        commGroups.forEach { group ->
                                            val isAnnouncement = group.groupType == "announcement"
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .clickable { activeGroupId = group.id }
                                                    .padding(horizontal = 14.dp, vertical = 12.dp)
                                                    .testTag("community_group_row"),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(44.dp)
                                                        .background(
                                                            if (isAnnouncement) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.primaryContainer,
                                                            RoundedCornerShape(12.dp)
                                                        ),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Icon(
                                                        imageVector = if (isAnnouncement) Icons.Default.Campaign else Icons.Default.Forum,
                                                        contentDescription = group.name,
                                                        tint = if (isAnnouncement) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.primary,
                                                        modifier = Modifier.size(22.dp)
                                                    )
                                                }
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Row(
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                                                    ) {
                                                        Text(
                                                            text = group.name,
                                                            style = MaterialTheme.typography.titleSmall,
                                                            fontWeight = FontWeight.SemiBold,
                                                            maxLines = 1,
                                                            overflow = TextOverflow.Ellipsis
                                                        )
                                                        if (group.adminsOnly) {
                                                            Icon(
                                                                imageVector = Icons.Default.Lock,
                                                                contentDescription = "Admins only",
                                                                tint = Gold700,
                                                                modifier = Modifier.size(13.dp)
                                                            )
                                                        }
                                                    }
                                                    val preview = group.lastMessageText?.takeIf { it.isNotBlank() }
                                                        ?: if (group.adminsOnly) {
                                                            if (isUrdu) "صرف ایڈمنز میسج بھیج سکتے ہیں" else "Only admins can send"
                                                        } else {
                                                            if (isUrdu) "چیٹ شروع کرنے کے لیے کھولیں" else "Tap to open chat"
                                                        }
                                                    Text(
                                                        text = preview,
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                }
                                                group.lastMessageAt?.let { ts ->
                                                    Text(
                                                        text = formatTimeShort(ts.seconds),
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant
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
        }
    }

    createGroupTarget?.let { comm ->
        var newName by remember { mutableStateOf("") }
        var newDesc by remember { mutableStateOf("") }
        var newType by remember { mutableStateOf("chat") }
        var saving by remember { mutableStateOf(false) }
        AlertDialog(
            onDismissRequest = { if (!saving) createGroupTarget = null },
            title = { Text(if (isUrdu) "نیا گروپ بنائیں" else "Create Group") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text(if (isUrdu) "گروپ کا نام" else "Group Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = newDesc,
                        onValueChange = { newDesc = it },
                        label = { Text(if (isUrdu) "تفصیل (اختیاری)" else "Description (optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(
                            selected = newType == "chat",
                            onClick = { newType = "chat" },
                            label = { Text(if (isUrdu) "چیٹ گروپ" else "Chat Group") }
                        )
                        FilterChip(
                            selected = newType == "announcement",
                            onClick = { newType = "announcement" },
                            label = { Text(if (isUrdu) "اعلانات" else "Announcements") }
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = !saving && newName.trim().length >= 2,
                    onClick = {
                        saving = true
                        scope.launch {
                            onCreateGroup(comm, newName, newDesc.ifBlank { null }, newType)
                            saving = false
                            createGroupTarget = null
                        }
                    }
                ) {
                    Text(if (isUrdu) "بنائیں" else "Create")
                }
            },
            dismissButton = {
                TextButton(enabled = !saving, onClick = { createGroupTarget = null }) {
                    Text(if (isUrdu) "منسوخ" else "Cancel")
                }
            }
        )
    }
}

@Composable
private fun CommunityChatView(
    community: Community,
    group: CommunityGroup,
    currentUserId: String?,
    currentUserName: String,
    currentUserPhotoUrl: String?,
    isAccountSuspended: Boolean = false,
    isSuperAdmin: Boolean = false,
    maintenanceMode: Boolean = false,
    isUrdu: Boolean,
    observeMessages: (String) -> Flow<List<CommunityMessage>>,
    onSendMessage: suspend (Community, CommunityGroup, String, String?, String, String?) -> Result<Unit>,
    onTogglePin: suspend (String, Boolean) -> Result<Unit>,
    onDeleteMessage: suspend (String) -> Result<Unit>,
    onSetAdminsOnly: suspend (String, Boolean) -> Result<Unit>,
    onRequireLogin: (String) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val messages by remember(group.id) { observeMessages(group.id) }.collectAsStateWithLifecycle(initialValue = emptyList())
    val listState = rememberLazyListState()

    val isAdmin = isSuperAdmin || (!currentUserId.isNullOrBlank() &&
        (currentUserId in community.adminUids || currentUserId in group.adminUids))
    val canPost = isAdmin || (!group.adminsOnly && group.groupType == "chat")

    var text by remember { mutableStateOf("") }
    var attachedImageUrl by remember { mutableStateOf<String?>(null) }
    var uploadingImage by remember { mutableStateOf(false) }
    var sending by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val imagePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            uploadingImage = true
            errorMsg = null
            scope.launch {
                val res = ImageUploadHelper.uploadImage(context, uri, maxDimensionPx = 1080)
                res.onSuccess { url -> attachedImageUrl = url }
                    .onFailure { err -> errorMsg = err.message ?: "Photo upload failed" }
                uploadingImage = false
            }
        }
    }

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.lastIndex)
        }
    }

    val pinnedMessage = remember(messages) { messages.lastOrNull { it.pinned } }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ChatWallpaper)
            .navigationBarsPadding()
            .imePadding()
    ) {
        // Chat top bar
        Surface(
            color = Emerald900,
            shadowElevation = 4.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 6.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack, modifier = Modifier.testTag("chat_back_button")) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = if (isUrdu) "واپس" else "Back",
                        tint = Color.White
                    )
                }
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .background(if (group.groupType == "announcement") Gold100 else Emerald100, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (group.groupType == "announcement") Icons.Default.Campaign else Icons.Default.Forum,
                        contentDescription = null,
                        tint = if (group.groupType == "announcement") Gold700 else Emerald800,
                        modifier = Modifier.size(22.dp)
                    )
                }
                Spacer(Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = group.name,
                        style = MaterialTheme.typography.titleMedium,
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = if (group.adminsOnly) {
                            if (isUrdu) "${community.name} • صرف ایڈمنز" else "${community.name} • Admins only"
                        } else {
                            community.name
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.82f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                if (isAdmin) {
                    IconButton(
                        onClick = { scope.launch { onSetAdminsOnly(group.id, !group.adminsOnly) } },
                        modifier = Modifier.testTag("toggle_admins_only_button")
                    ) {
                        Icon(
                            imageVector = if (group.adminsOnly) Icons.Default.Lock else Icons.Default.LockOpen,
                            contentDescription = if (group.adminsOnly) "Unlock chat" else "Admins only",
                            tint = Gold400
                        )
                    }
                }
            }
        }

        // Pinned message banner
        if (pinnedMessage != null) {
            Surface(
                color = Gold100,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.PushPin,
                        contentDescription = null,
                        tint = Gold700,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = pinnedMessage.text.ifBlank { if (isUrdu) "تصویر" else "Photo" },
                        style = MaterialTheme.typography.bodySmall,
                        color = Gold700,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        if (errorMsg != null) {
            Surface(color = Color(0xFFFEE2E2), modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = errorMsg ?: "",
                    color = Color(0xFF991B1B),
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                )
            }
        }

        // Messages list
        LazyColumn(
            state = listState,
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
        ) {
            items(items = messages, key = { it.id }) { msg ->
                val isMine = !currentUserId.isNullOrBlank() && msg.senderUid == currentUserId
                var menuOpen by remember { mutableStateOf(false) }

                Box(
                    modifier = Modifier.fillMaxWidth(),
                    contentAlignment = if (isMine) Alignment.CenterEnd else Alignment.CenterStart
                ) {
                    Surface(
                        color = if (isMine) SentBubbleGreen else Color.White,
                        shape = RoundedCornerShape(
                            topStart = 14.dp,
                            topEnd = 14.dp,
                            bottomStart = if (isMine) 14.dp else 4.dp,
                            bottomEnd = if (isMine) 4.dp else 14.dp
                        ),
                        shadowElevation = 1.dp,
                        modifier = Modifier
                            .widthIn(max = 310.dp)
                            .clickable(enabled = isAdmin || isMine) { menuOpen = true }
                    ) {
                        Column(modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = msg.senderName,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = Emerald800,
                                    fontWeight = FontWeight.Bold
                                )
                                if (msg.senderRole != "member") {
                                    Surface(
                                        color = if (msg.senderRole == "super_admin") Emerald900 else Gold100,
                                        shape = RoundedCornerShape(50)
                                    ) {
                                        Text(
                                            text = if (msg.senderRole == "super_admin") "SUPER ADMIN" else "ADMIN",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = if (msg.senderRole == "super_admin") Gold400 else Gold700,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                                        )
                                    }
                                }
                            }
                            if (!msg.imageUrl.isNullOrBlank()) {
                                Spacer(Modifier.height(4.dp))
                                SmartImage(
                                    model = msg.imageUrl,
                                    contentDescription = msg.senderName,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(max = 220.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                )
                            }
                            if (msg.text.isNotBlank()) {
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    text = msg.text,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Color(0xFF111827)
                                )
                            }
                            Spacer(Modifier.height(2.dp))
                            Row(
                                modifier = Modifier.align(Alignment.End),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                if (msg.pinned) {
                                    Icon(
                                        imageVector = Icons.Default.PushPin,
                                        contentDescription = "Pinned",
                                        tint = Gold700,
                                        modifier = Modifier.size(11.dp)
                                    )
                                }
                                msg.createdAt?.let { ts ->
                                    Text(
                                        text = formatTimeShort(ts.seconds),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color(0xFF64748B)
                                    )
                                }
                            }
                        }

                        DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                            if (isAdmin) {
                                DropdownMenuItem(
                                    text = { Text(if (msg.pinned) "Unpin" else "Pin Message") },
                                    leadingIcon = { Icon(Icons.Default.PushPin, contentDescription = null) },
                                    onClick = {
                                        menuOpen = false
                                        scope.launch { onTogglePin(msg.id, !msg.pinned) }
                                    }
                                )
                            }
                            if (isAdmin || isMine) {
                                DropdownMenuItem(
                                    text = { Text(if (isUrdu) "حذف کریں" else "Delete") },
                                    leadingIcon = { Icon(Icons.Default.Delete, contentDescription = null) },
                                    onClick = {
                                        menuOpen = false
                                        scope.launch { onDeleteMessage(msg.id) }
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }

        // Composer / Locked notice / Guest login prompt
        if (currentUserId.isNullOrBlank()) {
            Surface(color = Color.White, shadowElevation = 6.dp, modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = if (isUrdu) "میسج بھیجنے کے لیے گوگل سے لاگ ان کریں" else "Sign in with Google to chat",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            onRequireLogin(
                                if (isUrdu) "کمیونٹی میں میسج بھیجنے کے لیے گوگل سے لاگ ان کریں"
                                else "Please sign in with Google to send messages in the community."
                            )
                        },
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("community_login_to_chat_button")
                    ) {
                        Text(if (isUrdu) "لاگ ان" else "Sign In")
                    }
                }
            }
        } else if (maintenanceMode && !isSuperAdmin) {
            Surface(color = Color(0xFFFEE2E2), modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFF991B1B), modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = if (isUrdu) "مینٹیننس کی وجہ سے کمیونٹی چیٹ عارضی طور پر بند ہے۔"
                        else "Community messaging is paused during maintenance.",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF991B1B),
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        } else if (isAccountSuspended) {
            Surface(color = Color(0xFFFEE2E2), modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFF991B1B), modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = if (isUrdu) "آپ کا اکاؤنٹ فی الحال معطل ہے۔ آپ کمیونٹی میں میسج نہیں بھیج سکتے۔"
                        else "Your account is currently suspended. Sending community messages is disabled.",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF991B1B),
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        } else if (!canPost) {
            Surface(color = Gold100, modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Icon(Icons.Default.Lock, contentDescription = null, tint = Gold700, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = if (isUrdu) "اس گروپ میں صرف کمیونٹی ایڈمنز میسج کر سکتے ہیں۔"
                        else "Only Community Admins can send messages here.",
                        style = MaterialTheme.typography.bodySmall,
                        color = Gold700,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        } else {
            Surface(color = Color(0xFFF3F4F6), shadowElevation = 4.dp, modifier = Modifier.fillMaxWidth()) {
                Column {
                    if (attachedImageUrl != null) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SmartImage(
                                model = attachedImageUrl,
                                contentDescription = "Selected photo",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(8.dp))
                            )
                            Text(
                                text = if (isUrdu) "تصویر منسلک ہے" else "Photo attached",
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(onClick = { attachedImageUrl = null }) {
                                Icon(Icons.Default.Close, contentDescription = "Remove photo")
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        IconButton(
                            onClick = {
                                imagePicker.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            },
                            enabled = !uploadingImage,
                            modifier = Modifier.testTag("community_attach_photo_button")
                        ) {
                            if (uploadingImage) {
                                CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                            } else {
                                Icon(
                                    imageVector = Icons.Default.Image,
                                    contentDescription = if (isUrdu) "تصویر لگائیں" else "Attach photo",
                                    tint = Emerald800
                                )
                            }
                        }
                        OutlinedTextField(
                            value = text,
                            onValueChange = { text = it },
                            placeholder = {
                                Text(if (isUrdu) "پیغام لکھیں..." else "Message ${group.name}...")
                            },
                            shape = RoundedCornerShape(24.dp),
                            maxLines = 4,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("community_message_input")
                        )
                        Surface(
                            shape = CircleShape,
                            color = Emerald900,
                            modifier = Modifier
                                .size(48.dp)
                                .clip(CircleShape)
                                .clickable(enabled = !sending && !uploadingImage && (text.isNotBlank() || attachedImageUrl != null)) {
                                    sending = true
                                    errorMsg = null
                                    val draftText = text
                                    val draftImg = attachedImageUrl
                                    scope.launch {
                                        val res = onSendMessage(
                                            community,
                                            group,
                                            currentUserName,
                                            currentUserPhotoUrl,
                                            draftText,
                                            draftImg
                                        )
                                        res.onSuccess {
                                            text = ""
                                            attachedImageUrl = null
                                        }.onFailure { err ->
                                            errorMsg = err.message ?: "Failed to send message"
                                        }
                                        sending = false
                                    }
                                }
                                .testTag("community_send_button")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                if (sending) {
                                    CircularProgressIndicator(
                                        color = Gold400,
                                        modifier = Modifier.size(20.dp),
                                        strokeWidth = 2.dp
                                    )
                                } else {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.Send,
                                        contentDescription = if (isUrdu) "بھیجیں" else "Send",
                                        tint = Color.White,
                                        modifier = Modifier.size(20.dp)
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

private fun formatTimeShort(epochSeconds: Long): String {
    if (epochSeconds <= 0L) return ""
    val fmt = SimpleDateFormat("hh:mm a", Locale.getDefault())
    return fmt.format(Date(epochSeconds * 1000L))
}
