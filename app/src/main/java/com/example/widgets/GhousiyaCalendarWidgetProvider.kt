package com.example.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import com.example.utils.HijriCalendarUtil
import java.util.Calendar

class GhousiyaCalendarWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent?) {
        super.onReceive(context, intent)
        val action = intent?.action ?: return
        val appWidgetId = intent.getIntExtra(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        )

        when (action) {
            ACTION_CALENDAR_PREV_MONTH -> {
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    val current = WidgetDataHelper.getCalendarMonthOffset(context, appWidgetId)
                    WidgetDataHelper.setCalendarMonthOffset(context, appWidgetId, current - 1)
                    val mgr = AppWidgetManager.getInstance(context)
                    updateAppWidget(context, mgr, appWidgetId)
                }
            }
            ACTION_CALENDAR_NEXT_MONTH -> {
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    val current = WidgetDataHelper.getCalendarMonthOffset(context, appWidgetId)
                    WidgetDataHelper.setCalendarMonthOffset(context, appWidgetId, current + 1)
                    val mgr = AppWidgetManager.getInstance(context)
                    updateAppWidget(context, mgr, appWidgetId)
                }
            }
            ACTION_CALENDAR_TODAY -> {
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    WidgetDataHelper.resetCalendarMonthOffset(context, appWidgetId)
                    val mgr = AppWidgetManager.getInstance(context)
                    updateAppWidget(context, mgr, appWidgetId)
                }
            }
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED -> {
                updateAllWidgets(context)
            }
        }
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        super.onDeleted(context, appWidgetIds)
        for (id in appWidgetIds) {
            WidgetDataHelper.resetCalendarMonthOffset(context, id)
        }
    }

    companion object {
        const val ACTION_CALENDAR_PREV_MONTH = "com.example.widgets.ACTION_CALENDAR_PREV_MONTH"
        const val ACTION_CALENDAR_NEXT_MONTH = "com.example.widgets.ACTION_CALENDAR_NEXT_MONTH"
        const val ACTION_CALENDAR_TODAY = "com.example.widgets.ACTION_CALENDAR_TODAY"

        private const val REQUEST_CALENDAR_OPEN = 2001
        private const val REQUEST_PREV_BASE = 3000
        private const val REQUEST_NEXT_BASE = 4000
        private const val REQUEST_TODAY_BASE = 5000

        fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val views = RemoteViews(context.packageName, R.layout.widget_calendar)
            val monthOffset = WidgetDataHelper.getCalendarMonthOffset(context, appWidgetId)
            val totalOffsetDays = WidgetDataHelper.getTotalHijriOffset(context)

            val cal = Calendar.getInstance().apply {
                add(Calendar.MONTH, monthOffset)
            }
            val displayYear = cal.get(Calendar.YEAR)
            val displayMonth = cal.get(Calendar.MONTH) // 0..11

            // Gregorian Month Name
            val gregMonthNameEn = HijriCalendarUtil.gregorianMonthName(displayMonth, isUrdu = false)
            val gregMonthNameUr = HijriCalendarUtil.gregorianMonthName(displayMonth, isUrdu = true)
            views.setTextViewText(R.id.tv_cal_title, "$gregMonthNameEn $displayYear • $gregMonthNameUr")

            // Build 42 month grid cells
            val cells = HijriCalendarUtil.buildMonthGrid(displayYear, displayMonth, totalOffsetDays)

            // Calculate Hijri Subtitle
            val currentMonthCells = cells.filter { it.isCurrentMonth }
            val firstHijri = currentMonthCells.firstOrNull()?.hijri
            val lastHijri = currentMonthCells.lastOrNull()?.hijri
            val hijriSubtitle = if (firstHijri != null && lastHijri != null) {
                if (firstHijri.month == lastHijri.month) {
                    "${firstHijri.monthName(false)} ${firstHijri.year} AH • ${firstHijri.monthName(true)} ${firstHijri.year}ھ"
                } else {
                    "${firstHijri.monthName(false)} / ${lastHijri.monthName(false)} ${lastHijri.year} AH"
                }
            } else "Islamic Calendar"
            views.setTextViewText(R.id.tv_cal_hijri_subtitle, hijriSubtitle)

            // Cache colors
            val colorTodayText = ContextCompat.getColor(context, R.color.widget_today_text)
            val colorJumuahGreen = ContextCompat.getColor(context, R.color.widget_jumuah_green)
            val colorTextPrimary = ContextCompat.getColor(context, R.color.widget_text_primary)
            val colorGoldBright = ContextCompat.getColor(context, R.color.widget_gold_bright)
            val colorDim = ContextCompat.getColor(context, R.color.widget_dim_day)

            val pkg = context.packageName
            val res = context.resources

            for (i in 0 until 42) {
                if (i >= cells.size) break
                val cell = cells[i]
                val cellLayoutId = res.getIdentifier("cell_$i", "id", pkg)
                val tvGregId = res.getIdentifier("tv_greg_$i", "id", pkg)
                val tvHijriId = res.getIdentifier("tv_hijri_$i", "id", pkg)

                if (cellLayoutId == 0 || tvGregId == 0 || tvHijriId == 0) continue

                views.setTextViewText(tvGregId, cell.gregorianDay.toString())
                views.setTextViewText(tvHijriId, cell.hijri.day.toString())

                val isFriday = (i % 7 == 5) // Friday is 6th column (0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat)

                when {
                    cell.isToday -> {
                        views.setInt(cellLayoutId, "setBackgroundResource", R.drawable.widget_cal_cell_today)
                        views.setTextColor(tvGregId, colorTodayText)
                        views.setTextColor(tvHijriId, colorTodayText)
                    }
                    cell.isCurrentMonth -> {
                        if (isFriday) {
                            views.setInt(cellLayoutId, "setBackgroundResource", R.drawable.widget_cal_cell_friday)
                            views.setTextColor(tvGregId, colorJumuahGreen)
                            views.setTextColor(tvHijriId, colorGoldBright)
                        } else {
                            views.setInt(cellLayoutId, "setBackgroundResource", R.drawable.widget_cal_cell_normal)
                            views.setTextColor(tvGregId, colorTextPrimary)
                            views.setTextColor(tvHijriId, colorGoldBright)
                        }
                    }
                    else -> {
                        views.setInt(cellLayoutId, "setBackgroundResource", R.drawable.widget_cal_cell_normal)
                        views.setTextColor(tvGregId, colorDim)
                        views.setTextColor(tvHijriId, colorDim)
                    }
                }
            }

            // Navigation Buttons PendingIntents
            val prevIntent = Intent(context, GhousiyaCalendarWidgetProvider::class.java).apply {
                action = ACTION_CALENDAR_PREV_MONTH
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            }
            val prevPending = PendingIntent.getBroadcast(
                context,
                REQUEST_PREV_BASE + appWidgetId,
                prevIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_cal_prev, prevPending)

            val nextIntent = Intent(context, GhousiyaCalendarWidgetProvider::class.java).apply {
                action = ACTION_CALENDAR_NEXT_MONTH
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            }
            val nextPending = PendingIntent.getBroadcast(
                context,
                REQUEST_NEXT_BASE + appWidgetId,
                nextIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_cal_next, nextPending)

            val todayIntent = Intent(context, GhousiyaCalendarWidgetProvider::class.java).apply {
                action = ACTION_CALENDAR_TODAY
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            }
            val todayPending = PendingIntent.getBroadcast(
                context,
                REQUEST_TODAY_BASE + appWidgetId,
                todayIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_cal_today, todayPending)

            // Open app on Islamic Calendar screen
            val openCalIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("EXTRA_TARGET_ROUTE", "hijri_calendar")
            }
            val openCalPending = PendingIntent.getActivity(
                context,
                REQUEST_CALENDAR_OPEN,
                openCalIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_cal_open, openCalPending)
            views.setOnClickPendingIntent(R.id.widget_calendar_root, openCalPending)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }

        fun updateAllWidgets(context: Context) {
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val componentName = ComponentName(context, GhousiyaCalendarWidgetProvider::class.java)
            val appWidgetIds = appWidgetManager.getAppWidgetIds(componentName)
            for (id in appWidgetIds) {
                updateAppWidget(context, appWidgetManager, id)
            }
        }
    }
}
