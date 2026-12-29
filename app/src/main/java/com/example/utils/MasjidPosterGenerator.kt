package com.example.utils

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.util.Base64
import android.widget.Toast
import androidx.compose.ui.graphics.toArgb
import androidx.core.content.FileProvider
import com.example.data.Masjid
import com.example.ui.theme.GhousiyaThemePalette
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlin.math.max

enum class MasjidPosterMode {
    TIMINGS,
    ANNOUNCEMENT
}

enum class MasjidAelanCategory(
    val labelEn: String,
    val labelUr: String,
    val posterBadge: String,
    val defaultHeadline: String
) {
    GENERAL("General Aelan", "عام اعلان", "MASJID AELAN • مسجد کا اعلان", "اہم اعلان • Masjid Announcement"),
    JUMMAH("Jummah & Bayan", "جمعہ و بیان", "JUMMAH BAYAN • جمعہ مبارک و بیان", "خصوصی خطاب و نمازِ جمعہ"),
    PRAYER("Namaz Update", "اوقاتِ نماز", "NAMAZ TIMINGS • اوقاتِ نماز تبدیلی", "نماز کے نئے اوقات کا اعلان"),
    RAMADAN("Ramadan / Eid", "رمضان و عید", "RAMADAN / EID • رمضان و عید اعلان", "سحری، افطاری و تراویح کا اعلان"),
    TALEEM("Dars & Taleem", "درس و محفل", "DARS & TALEEM • درسِ قرآن و حدیث", "محفلِ ذکر و درسِ قرآن")
}

object MasjidPosterGenerator {

    private val httpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .build()
    }

    suspend fun loadRemoteOrDataBitmap(url: String?): Bitmap? = withContext(Dispatchers.IO) {
        val clean = url?.trim()?.takeIf { it.isNotBlank() } ?: return@withContext null
        runCatching {
            if (clean.startsWith("data:image/")) {
                val commaIdx = clean.indexOf(',')
                val b64 = if (commaIdx != -1) clean.substring(commaIdx + 1) else clean
                val bytes = Base64.decode(b64, Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            } else if (clean.startsWith("https://")) {
                val req = Request.Builder().url(clean).build()
                httpClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) return@use null
                    val bytes = resp.body?.bytes() ?: return@use null
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                }
            } else {
                null
            }
        }.getOrNull()
    }

    suspend fun renderPosterBitmap(
        masjid: Masjid,
        palette: GhousiyaThemePalette,
        brandName: String,
        mode: MasjidPosterMode,
        aelanCategory: MasjidAelanCategory = MasjidAelanCategory.GENERAL,
        aelanTitle: String = "",
        aelanBody: String = "",
        aelanSchedule: String = "",
        includeTimingsStrip: Boolean = true,
        cachedPhotoBitmap: Bitmap? = null,
        logoBitmap: Bitmap? = null,
        webDisplayUrl: String? = null
    ): Bitmap = withContext(Dispatchers.Default) {
        val w = 1080
        val h = 1350
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        val deepBg = palette.onPrimaryContainer.toArgb()
        val primaryColor = palette.primary.toArgb()
        val primaryDark = palette.primaryDark.toArgb()
        val accentGold = palette.secondary.toArgb()
        val accentLight = palette.secondaryContainer.toArgb()
        val primarySoft = palette.primaryContainer.toArgb()
        val surfaceColor = palette.surface.toArgb()
        val onSurfaceColor = palette.onSurface.toArgb()
        val outlineColor = palette.outline.toArgb()

        // Background gradient matched to active ThemePalette
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                0f, 0f, w.toFloat(), h.toFloat(),
                intArrayOf(deepBg, primaryColor, primaryDark),
                floatArrayOf(0f, 0.55f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), bgPaint)

        // Subtle glows
        val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(34, Color.red(accentGold), Color.green(accentGold), Color.blue(accentGold))
        }
        canvas.drawCircle(w / 2f, 120f, 270f, glowPaint)
        glowPaint.color = Color.argb(20, Color.red(accentLight), Color.green(accentLight), Color.blue(accentLight))
        canvas.drawCircle(w - 90f, h - 140f, 200f, glowPaint)

        // Outer & inner decorative theme borders
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = accentGold
            strokeWidth = 5f
        }
        canvas.drawRoundRect(RectF(28f, 28f, w - 28f, h - 28f), 36f, 36f, borderPaint)

        borderPaint.color = Color.argb(125, Color.red(accentLight), Color.green(accentLight), Color.blue(accentLight))
        borderPaint.strokeWidth = 2f
        canvas.drawRoundRect(RectF(42f, 42f, w - 42f, h - 42f), 28f, 28f, borderPaint)

        // Prominent App Logo Crest at top-center
        val logoRadius = 38f
        val logoCy = 98f
        val logoBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = if (logoBitmap != null && !logoBitmap.isRecycled) surfaceColor else deepBg
        }
        canvas.drawCircle(w / 2f, logoCy, logoRadius, logoBgPaint)
        if (logoBitmap != null && !logoBitmap.isRecycled) {
            val clipPath = Path().apply {
                addCircle(w / 2f, logoCy, logoRadius, Path.Direction.CW)
            }
            canvas.save()
            canvas.clipPath(clipPath)
            val box = logoRadius * 2f - 8f
            val scale = kotlin.math.min(box / logoBitmap.width.toFloat(), box / logoBitmap.height.toFloat())
            val lw = logoBitmap.width * scale
            val lh = logoBitmap.height * scale
            canvas.drawBitmap(
                logoBitmap,
                null,
                RectF(w / 2f - lw / 2f, logoCy - lh / 2f, w / 2f + lw / 2f, logoCy + lh / 2f),
                Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
            )
            canvas.restore()
        } else {
            val emblemPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = accentGold }
            canvas.drawCircle(w / 2f - 3f, logoCy, 20f, emblemPaint)
            emblemPaint.color = deepBg
            canvas.drawCircle(w / 2f + 5f, logoCy - 4f, 16f, emblemPaint)
        }
        borderPaint.color = accentGold
        borderPaint.strokeWidth = 3f
        canvas.drawCircle(w / 2f, logoCy, logoRadius, borderPaint)

        // Header Brand Name + Subtitle
        val cleanBrand = brandName.ifBlank { "GHOUSIYA ISLAMIC" }.uppercase(Locale.getDefault())
        val brandPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = accentLight
            textAlign = Paint.Align.CENTER
            textSize = 31f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        canvas.drawText(cleanBrand, w / 2f, 172f, brandPaint)

        val subHeaderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(228, 255, 255, 255)
            textAlign = Paint.Align.CENTER
            textSize = 22f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val subtitleText = if (mode == MasjidPosterMode.ANNOUNCEMENT) {
            aelanCategory.posterBadge
        } else {
            "PRAYER TIMINGS & LOCATION • نماز کے اوقات"
        }
        canvas.drawText(subtitleText, w / 2f, 208f, subHeaderPaint)

        var y = 234f

        // Optional Masjid Hero Photo
        if (cachedPhotoBitmap != null && !cachedPhotoBitmap.isRecycled) {
            val photoH = if (mode == MasjidPosterMode.ANNOUNCEMENT) 215f else 255f
            val targetRect = RectF(78f, y, w - 78f, y + photoH)
            val clipPath = Path().apply {
                addRoundRect(targetRect, 24f, 24f, Path.Direction.CW)
            }
            canvas.save()
            canvas.clipPath(clipPath)
            val scale = max(targetRect.width() / cachedPhotoBitmap.width, photoH / cachedPhotoBitmap.height)
            val drawW = cachedPhotoBitmap.width * scale
            val drawH = cachedPhotoBitmap.height * scale
            val left = targetRect.centerX() - drawW / 2f
            val top = targetRect.centerY() - drawH / 2f
            canvas.drawBitmap(
                cachedPhotoBitmap,
                null,
                RectF(left, top, left + drawW, top + drawH),
                Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
            )
            canvas.restore()

            borderPaint.color = accentGold
            borderPaint.strokeWidth = 3f
            canvas.drawRoundRect(targetRect, 24f, 24f, borderPaint)
            y += photoH + 26f
        } else {
            y += 14f
        }

        // Masjid Name
        val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = if (mode == MasjidPosterMode.TIMINGS) 48f else 44f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        y = drawCenteredTextBlock(canvas, masjid.name, titlePaint, w - 160, y, 2) + 12f

        // Area Pill
        val areaLabel = masjid.areaName.ifBlank { "Approved Masjid" }
        val pillTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 24f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val pillWidth = (pillTextPaint.measureText(areaLabel) + 60f).coerceIn(200f, 680f)
        val pillRect = RectF((w - pillWidth) / 2f, y, (w + pillWidth) / 2f, y + 48f)
        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = accentGold }
        canvas.drawRoundRect(pillRect, 24f, 24f, fillPaint)
        pillTextPaint.color = pickContrastColor(accentGold, deepBg)
        canvas.drawText(areaLabel, w / 2f, y + 33f, pillTextPaint)
        y += 66f

        // Address
        if (masjid.address.isNotBlank()) {
            val addrPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(228, 255, 255, 255)
                textSize = if (mode == MasjidPosterMode.TIMINGS) 25f else 22f
            }
            val maxAddrLines = if (mode == MasjidPosterMode.TIMINGS) 2 else 1
            y = drawCenteredTextBlock(canvas, masjid.address, addrPaint, w - 180, y, maxAddrLines) + 10f
        }

        if (mode == MasjidPosterMode.TIMINGS) {
            val hasCoords = masjid.latitude != 0.0 || masjid.longitude != 0.0
            if (hasCoords) {
                val gpsPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = accentLight
                    textAlign = Paint.Align.CENTER
                    textSize = 22f
                    typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                }
                canvas.drawText(
                    String.format(Locale.US, "GPS: %.5f, %.5f", masjid.latitude, masjid.longitude),
                    w / 2f,
                    y + 20f,
                    gpsPaint
                )
                y += 46f
            } else {
                y += 14f
            }

            // Prayer Timings Card
            val rows = buildList {
                add("Fajr • فجر" to TimeUtils.format12Hour(masjid.fajr))
                add("Zuhr • ظہر" to TimeUtils.format12Hour(masjid.zuhr))
                add("Asr • عصر" to TimeUtils.format12Hour(masjid.asr))
                add("Maghrib • مغرب" to TimeUtils.format12Hour(masjid.maghrib))
                add("Isha • عشاء" to TimeUtils.format12Hour(masjid.isha))
                if (!masjid.jummah.isNullOrBlank()) {
                    add("Jummah • جمعہ" to TimeUtils.format12Hour(masjid.jummah))
                }
            }

            val cleanWebDisplay = webDisplayUrl?.trim()?.takeIf { it.isNotBlank() }
            val footerReserve = if (cleanWebDisplay != null) 158f else 124f
            val cardBottom = h - footerReserve
            val cardRect = RectF(78f, y, w - 78f, max(y + 320f, cardBottom))
            val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = surfaceColor }
            canvas.drawRoundRect(cardRect, 28f, 28f, cardPaint)
            borderPaint.color = Color.argb(120, Color.red(accentGold), Color.green(accentGold), Color.blue(accentGold))
            borderPaint.strokeWidth = 2f
            canvas.drawRoundRect(cardRect, 28f, 28f, borderPaint)

            val rowH = (cardRect.height() - 40f) / rows.size.toFloat()
            val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = primaryColor
                textAlign = Paint.Align.LEFT
                textSize = if (rows.size > 5) 31f else 34f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val timePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = deepBg
                textAlign = Paint.Align.CENTER
                textSize = if (rows.size > 5) 31f else 34f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val timeBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = primarySoft }
            val dividerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = outlineColor
                strokeWidth = 2f
            }

            rows.forEachIndexed { idx, (label, timeText) ->
                val top = cardRect.top + 20f + idx * rowH
                val cy = top + rowH / 2f
                canvas.drawText(label, 122f, cy + 11f, labelPaint)

                val pillW = 240f
                val pillH = (rowH * 0.68f).coerceIn(46f, 66f)
                val tRect = RectF(w - 122f - pillW, cy - pillH / 2f, w - 122f, cy + pillH / 2f)
                canvas.drawRoundRect(tRect, 16f, 16f, timeBgPaint)
                canvas.drawText(timeText, tRect.centerX(), cy + 11f, timePaint)

                if (idx < rows.size - 1) {
                    canvas.drawLine(118f, top + rowH, w - 118f, top + rowH, dividerPaint)
                }
            }
        } else {
            // ANNOUNCEMENT POSTER MODE
            val stripH = if (includeTimingsStrip) 128f else 0f
            val cleanWebDisplay = webDisplayUrl?.trim()?.takeIf { it.isNotBlank() }
            val footerReserve = if (cleanWebDisplay != null) 156f else 122f
            val cardBottom = h - footerReserve - stripH - (if (stripH > 0f) 16f else 0f)
            val cardRect = RectF(76f, y + 6f, w - 76f, max(y + 290f, cardBottom))

            val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = surfaceColor }
            canvas.drawRoundRect(cardRect, 28f, 28f, cardPaint)
            borderPaint.color = accentGold
            borderPaint.strokeWidth = 3f
            canvas.drawRoundRect(cardRect, 28f, 28f, borderPaint)

            // Top badge inside announcement card
            val badgeRect = RectF(108f, cardRect.top + 24f, w - 108f, cardRect.top + 72f)
            val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = primarySoft }
            canvas.drawRoundRect(badgeRect, 24f, 24f, badgePaint)
            val badgeTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = primaryColor
                textAlign = Paint.Align.CENTER
                textSize = 23f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            canvas.drawText("ضروری اعلان • OFFICIAL ANNOUNCEMENT", w / 2f, badgeRect.top + 32f, badgeTextPaint)

            var cy = cardRect.top + 96f
            val headPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = deepBg
                textSize = 38f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val headline = aelanTitle.trim().ifBlank { aelanCategory.defaultHeadline }
            cy = drawCenteredTextBlock(canvas, headline, headPaint, w - 200, cy, 2) + 14f

            // Divider
            val divPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(120, Color.red(accentGold), Color.green(accentGold), Color.blue(accentGold))
                strokeWidth = 2f
            }
            canvas.drawLine(220f, cy, w - 220f, cy, divPaint)
            cy += 18f

            val bodyPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = onSurfaceColor
                textSize = 29f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
            }
            val cleanBody = aelanBody.trim().ifBlank {
                "تمام اہلِ محلہ کو مطلع کیا جاتا ہے کہ مسجد میں بروقت تشریف لائیں۔"
            }
            val maxLines = if (includeTimingsStrip) 5 else 7
            cy = drawCenteredTextBlock(canvas, cleanBody, bodyPaint, w - 200, cy, maxLines) + 14f

            val sched = aelanSchedule.trim()
            if (sched.isNotBlank() && cy + 54f < cardRect.bottom - 10f) {
                val schedPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = deepBg
                    textAlign = Paint.Align.CENTER
                    textSize = 23f
                    typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                }
                val sw = (schedPaint.measureText(sched) + 56f).coerceIn(240f, w - 220f)
                val sRect = RectF((w - sw) / 2f, cardRect.bottom - 70f, (w + sw) / 2f, cardRect.bottom - 22f)
                val sBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = accentLight }
                canvas.drawRoundRect(sRect, 24f, 24f, sBg)
                borderPaint.color = accentGold
                borderPaint.strokeWidth = 2f
                canvas.drawRoundRect(sRect, 24f, 24f, borderPaint)
                canvas.drawText(sched, w / 2f, sRect.top + 32f, schedPaint)
            }

            if (includeTimingsStrip) {
                val stripY = cardRect.bottom + 18f
                val stripRect = RectF(76f, stripY, w - 76f, stripY + stripH)
                val stripBg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.argb(150, Color.red(deepBg), Color.green(deepBg), Color.blue(deepBg))
                }
                canvas.drawRoundRect(stripRect, 22f, 22f, stripBg)
                borderPaint.color = Color.argb(145, Color.red(accentGold), Color.green(accentGold), Color.blue(accentGold))
                borderPaint.strokeWidth = 2f
                canvas.drawRoundRect(stripRect, 22f, 22f, borderPaint)

                val stripItems = buildList {
                    add("Fajr" to TimeUtils.format12Hour(masjid.fajr))
                    add("Zuhr" to TimeUtils.format12Hour(masjid.zuhr))
                    add("Asr" to TimeUtils.format12Hour(masjid.asr))
                    add("Maghrib" to TimeUtils.format12Hour(masjid.maghrib))
                    add("Isha" to TimeUtils.format12Hour(masjid.isha))
                    if (!masjid.jummah.isNullOrBlank()) {
                        add("Jummah" to TimeUtils.format12Hour(masjid.jummah))
                    }
                }
                val colW = (w - 180f) / stripItems.size.toFloat()
                val lblPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = accentLight
                    textAlign = Paint.Align.CENTER
                    textSize = 20f
                    typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                }
                val tmPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.WHITE
                    textAlign = Paint.Align.CENTER
                    textSize = 21f
                    typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                }
                stripItems.forEachIndexed { idx, (lbl, tm) ->
                    val cx = 90f + colW * idx + colW / 2f
                    canvas.drawText(lbl, cx, stripY + 48f, lblPaint)
                    canvas.drawText(tm, cx, stripY + 88f, tmPaint)
                }
            }
        }

        // Footer (Super Admin Web URL pill + Date/Theme line)
        val cleanWebDisplay = webDisplayUrl?.trim()?.takeIf { it.isNotBlank() }
        if (cleanWebDisplay != null) {
            val webText = "🌐 $cleanWebDisplay"
            val webTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textAlign = Paint.Align.CENTER
                textSize = 21f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val webPillW = (webTextPaint.measureText(webText) + 54f).coerceIn(280f, w - 152f)
            val webPillY = h - 140f
            val webRect = RectF((w - webPillW) / 2f, webPillY, (w + webPillW) / 2f, webPillY + 40f)
            val webBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(56, Color.red(accentGold), Color.green(accentGold), Color.blue(accentGold))
            }
            canvas.drawRoundRect(webRect, 20f, 20f, webBgPaint)
            borderPaint.color = Color.argb(185, Color.red(accentGold), Color.green(accentGold), Color.blue(accentGold))
            borderPaint.strokeWidth = 2f
            canvas.drawRoundRect(webRect, 20f, 20f, borderPaint)
            canvas.drawText(webText, w / 2f, webPillY + 27f, webTextPaint)
        }

        val today = SimpleDateFormat("dd MMM yyyy", Locale.getDefault()).format(Date())
        val footerText = if (mode == MasjidPosterMode.ANNOUNCEMENT) {
            "$today  •  ${palette.nameEn}"
        } else {
            "$today  •  OpenStreetMap Verified Location"
        }
        val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(220, 255, 255, 255)
            textAlign = Paint.Align.CENTER
            textSize = 21f
        }
        canvas.drawText(footerText, w / 2f, h - 66f, footerPaint)

        bmp
    }

    private fun drawCenteredTextBlock(
        canvas: Canvas,
        text: String,
        paint: TextPaint,
        maxWidth: Int,
        startY: Float,
        maxLines: Int
    ): Float {
        val layout = StaticLayout.Builder
            .obtain(text, 0, text.length, paint, maxWidth)
            .setAlignment(Layout.Alignment.ALIGN_CENTER)
            .setLineSpacing(4f, 1.05f)
            .setMaxLines(maxLines)
            .build()
        canvas.save()
        canvas.translate((canvas.width - maxWidth) / 2f, startY)
        layout.draw(canvas)
        canvas.restore()
        return startY + layout.height
    }

    private fun pickContrastColor(bgColor: Int, darkFallback: Int): Int {
        val lum = (0.299 * Color.red(bgColor) + 0.587 * Color.green(bgColor) + 0.114 * Color.blue(bgColor)) / 255.0
        return if (lum > 0.56) darkFallback else Color.WHITE
    }

    suspend fun sharePosterBitmap(
        context: Context,
        bitmap: Bitmap,
        title: String,
        caption: String
    ) {
        val uri: Uri? = withContext(Dispatchers.IO) {
            runCatching {
                val dir = File(context.cacheDir, "posters").apply { mkdirs() }
                dir.listFiles()?.sortedByDescending { it.lastModified() }?.drop(5)?.forEach { it.delete() }
                val file = File(dir, "ghousiya_poster_${System.currentTimeMillis()}.png")
                FileOutputStream(file).use { out ->
                    bitmap.compress(Bitmap.CompressFormat.PNG, 96, out)
                }
                FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
            }.getOrNull()
        }

        if (uri == null) {
            Toast.makeText(context, "Could not prepare poster image for sharing.", Toast.LENGTH_SHORT).show()
            return
        }

        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, title)
            putExtra(Intent.EXTRA_TEXT, caption)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(intent, title).apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        runCatching {
            context.startActivity(chooser)
        }.onFailure {
            Toast.makeText(context, "No share target available.", Toast.LENGTH_SHORT).show()
        }
    }
}
