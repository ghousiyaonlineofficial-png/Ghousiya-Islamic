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

class GhousiyaPrayerWidgetProvider : AppWidgetProvider() {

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
        if (action == ACTION_REFRESH_PRAYER_WIDGET ||
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_TIMEZONE_CHANGED ||
            action == Intent.ACTION_BOOT_COMPLETED
        ) {
            updateAllWidgets(context)
        }
    }

    companion object {
        const val ACTION_REFRESH_PRAYER_WIDGET = "com.example.widgets.ACTION_REFRESH_PRAYER_WIDGET"
        private const val REQUEST_ROOT_CLICK = 1001
        private const val REQUEST_REFRESH_CLICK = 1002

        fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val views = RemoteViews(context.packageName, R.layout.widget_prayer)
            val snapshot = WidgetDataHelper.getPrayerSnapshot(context)

            // Header info
            views.setTextViewText(R.id.tv_masjid_name, snapshot.masjidName)
            views.setTextViewText(R.id.tv_masjid_address, snapshot.masjidAddress)
            views.setTextViewText(
                R.id.tv_hijri_date,
                if (snapshot.isUrdu) snapshot.hijriDateUrdu else snapshot.hijriDateEnglish
            )

            // Next Prayer Hero Showcase
            views.setTextViewText(
                R.id.tv_next_prayer_name,
                if (snapshot.isUrdu) snapshot.nextPrayerNameUrdu else snapshot.nextPrayerNameEn
            )
            views.setTextViewText(R.id.tv_next_prayer_time, snapshot.nextPrayerTime12h)
            views.setTextViewText(
                R.id.tv_next_prayer_countdown,
                if (snapshot.isUrdu) snapshot.countdownTextUrdu else snapshot.countdownTextEn
            )

            // All 5 Prayer Times in Bottom Row
            views.setTextViewText(R.id.tv_fajr_name, if (snapshot.isUrdu) "فجر" else "Fajr")
            views.setTextViewText(R.id.tv_fajr_time, snapshot.fajrTime12h)

            views.setTextViewText(R.id.tv_zuhr_name, if (snapshot.isUrdu) "ظہر" else "Zuhr")
            views.setTextViewText(R.id.tv_zuhr_time, snapshot.zuhrTime12h)

            views.setTextViewText(R.id.tv_asr_name, if (snapshot.isUrdu) "عصر" else "Asr")
            views.setTextViewText(R.id.tv_asr_time, snapshot.asrTime12h)

            views.setTextViewText(R.id.tv_maghrib_name, if (snapshot.isUrdu) "مغرب" else "Maghrib")
            views.setTextViewText(R.id.tv_maghrib_time, snapshot.maghribTime12h)

            views.setTextViewText(R.id.tv_isha_name, if (snapshot.isUrdu) "عشاء" else "Isha")
            views.setTextViewText(R.id.tv_isha_time, snapshot.ishaTime12h)

            // Configure Active / Highlighted Prayer Pill
            val prayerPills = listOf(
                Triple("fajr", R.id.pill_fajr, Pair(R.id.tv_fajr_name, R.id.tv_fajr_time)),
                Triple("zuhr", R.id.pill_zuhr, Pair(R.id.tv_zuhr_name, R.id.tv_zuhr_time)),
                Triple("asr", R.id.pill_asr, Pair(R.id.tv_asr_name, R.id.tv_asr_time)),
                Triple("maghrib", R.id.pill_maghrib, Pair(R.id.tv_maghrib_name, R.id.tv_maghrib_time)),
                Triple("isha", R.id.pill_isha, Pair(R.id.tv_isha_name, R.id.tv_isha_time))
            )

            val activeColorText = ContextCompat.getColor(context, R.color.widget_pill_active_text)
            val normalColorSecondary = ContextCompat.getColor(context, R.color.widget_text_secondary)
            val normalColorPrimary = ContextCompat.getColor(context, R.color.widget_text_primary)

            for ((key, pillLayoutId, textIds) in prayerPills) {
                val (nameId, timeId) = textIds
                if (key == snapshot.nextPrayerKey) {
                    views.setInt(pillLayoutId, "setBackgroundResource", R.drawable.widget_pill_active)
                    views.setTextColor(nameId, activeColorText)
                    views.setTextColor(timeId, activeColorText)
                } else {
                    views.setInt(pillLayoutId, "setBackgroundResource", R.drawable.widget_pill_normal)
                    views.setTextColor(nameId, normalColorSecondary)
                    views.setTextColor(timeId, normalColorPrimary)
                }
            }

            // PendingIntent 1: Click entire widget to launch app on Prayer / Masjids Screen
            val openAppIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("EXTRA_TARGET_ROUTE", "masjids")
            }
            val openPendingIntent = PendingIntent.getActivity(
                context,
                REQUEST_ROOT_CLICK,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_prayer_root, openPendingIntent)

            // PendingIntent 2: Click Refresh icon to update prayer widget immediately
            val refreshIntent = Intent(context, GhousiyaPrayerWidgetProvider::class.java).apply {
                action = ACTION_REFRESH_PRAYER_WIDGET
            }
            val refreshPendingIntent = PendingIntent.getBroadcast(
                context,
                REQUEST_REFRESH_CLICK,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_refresh, refreshPendingIntent)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }

        fun updateAllWidgets(context: Context) {
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val componentName = ComponentName(context, GhousiyaPrayerWidgetProvider::class.java)
            val appWidgetIds = appWidgetManager.getAppWidgetIds(componentName)
            for (id in appWidgetIds) {
                updateAppWidget(context, appWidgetManager, id)
            }
        }
    }
}
