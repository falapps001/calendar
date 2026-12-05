package io.github.falapps001.calendarwidget

import android.app.Activity
import android.appwidget.AppWidgetHost
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Bundle
import android.widget.LinearLayout

// Debug builds only: hosts the widget at a few sizes so it can be checked without a launcher.
// Needs: adb shell appwidget grantbind --package io.github.falapps001.calendarwidget
class HostActivity : Activity() {
    private lateinit var host: AppWidgetHost
    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        host = AppWidgetHost(this, 77); host.startListening()
        val mgr = AppWidgetManager.getInstance(this); val cn = ComponentName(this, CalendarWidget::class.java)
        host.appWidgetIds.forEach { host.deleteAppWidgetId(it) }
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(24, 60, 24, 24); setBackgroundColor(0xFF6E7F99.toInt()) }
        val d = resources.displayMetrics.density
        for ((w, h) in listOf(340 to 200, 170 to 170, 340 to 300)) {
            val id = host.allocateAppWidgetId()
            val opts = Bundle().apply { putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, w); putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, w)
                putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, h); putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, h) }
            if (!mgr.bindAppWidgetIdIfAllowed(id, cn, opts)) { title = "bind not allowed"; continue }
            val v = host.createView(this, id, mgr.getAppWidgetInfo(id))
            box.addView(v, LinearLayout.LayoutParams((w * d).toInt(), (h * d).toInt()).apply { bottomMargin = (12 * d).toInt() })
            Render.one(this, mgr, id); mgr.notifyAppWidgetViewDataChanged(intArrayOf(id), R.id.list)
            mgr.notifyAppWidgetViewDataChanged(intArrayOf(id), R.id.listL); mgr.notifyAppWidgetViewDataChanged(intArrayOf(id), R.id.listR)
        }
        setContentView(box)
    }
    override fun onDestroy() { host.stopListening(); super.onDestroy() }
}
