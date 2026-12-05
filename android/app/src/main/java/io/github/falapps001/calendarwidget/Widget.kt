package io.github.falapps001.calendarwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.text.SpannableString
import android.text.Spanned
import android.text.style.StyleSpan
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import androidx.work.*
import java.time.LocalDateTime
import java.util.concurrent.TimeUnit

private val DOW = arrayOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")
private val MON = arrayOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

class CalendarWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        Render.all(ctx); Refresh.schedule(ctx); Refresh.now(ctx, ExistingWorkPolicy.KEEP)
    }
    override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, o: Bundle) { Render.one(ctx, mgr, id) }
    override fun onEnabled(ctx: Context) { Refresh.schedule(ctx) }
    override fun onDisabled(ctx: Context) { WorkManager.getInstance(ctx).cancelUniqueWork(Refresh.PERIODIC) }
}

object Render {
    fun ids(ctx: Context): IntArray =
        AppWidgetManager.getInstance(ctx).getAppWidgetIds(ComponentName(ctx, CalendarWidget::class.java))

    fun all(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        for (id in ids(ctx)) one(ctx, mgr, id)
        mgr.notifyAppWidgetViewDataChanged(ids(ctx), R.id.list)
        mgr.notifyAppWidgetViewDataChanged(ids(ctx), R.id.listL)
        mgr.notifyAppWidgetViewDataChanged(ids(ctx), R.id.listR)
    }

    private fun openApp(ctx: Context, mutable: Boolean): PendingIntent = PendingIntent.getActivity(
        ctx, if (mutable) 1 else 0, Intent(Intent.ACTION_VIEW, Uri.parse(Net.APP_URL)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        PendingIntent.FLAG_UPDATE_CURRENT or (if (mutable) PendingIntent.FLAG_MUTABLE else PendingIntent.FLAG_IMMUTABLE)
    )

    fun wx(v: RemoteViews, w: Wx?) {
        val ids = intArrayOf(R.id.wIcon, R.id.wMax, R.id.wMin, R.id.wRain)
        if (w == null) { ids.forEach { v.setViewVisibility(it, View.GONE) }; return }
        ids.forEach { v.setViewVisibility(it, View.VISIBLE) }
        v.setTextViewText(R.id.wIcon, wmo(w.code)); v.setTextViewText(R.id.wMax, "${w.max}°"); v.setTextViewText(R.id.wMin, "${w.min}°")
        if (w.rain != null) v.setTextViewText(R.id.wRain, "💧${w.rain}%") else v.setViewVisibility(R.id.wRain, View.GONE)
    }

    fun one(ctx: Context, mgr: AppWidgetManager, id: Int) {
        val o = mgr.getAppWidgetOptions(id)
        val wide = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) >= 260
        val narrow = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 300) < 180
        val v = RemoteViews(ctx.packageName, if (wide) R.layout.widget_wide else R.layout.widget)
        val now = LocalDateTime.now(); val D = Data.of(Net.cached(ctx))
        v.setTextViewText(R.id.hDate, "${DOW[now.dayOfWeek.value % 7]} ${now.dayOfMonth}")
        v.setTextViewText(R.id.hMonth, MON[now.monthValue - 1])
        v.setViewVisibility(R.id.hMonth, if (narrow) View.GONE else View.VISIBLE)
        wx(v, Net.weather(ctx, D, false)[keyOf(now.toLocalDate())])
        val pr = if (D.prayer) Prayer.next(Net.locOf(D), now) else null
        if (pr != null) { v.setViewVisibility(R.id.hPr, View.VISIBLE); v.setTextViewText(R.id.hPr, (if (narrow) "" else "🕌 ") + "${pr.name} ${timeLabel(pr.min, D.clock)}") }
        else v.setViewVisibility(R.id.hPr, View.GONE)
        val err = if (!Net.signedIn(ctx)) "Open the Calendar Widget app to sign in." else Net.error(ctx)
        v.setViewVisibility(R.id.hErr, if (err != null) View.VISIBLE else View.GONE); v.setTextViewText(R.id.hErr, err ?: "")
        v.setOnClickPendingIntent(R.id.header, openApp(ctx, false))
        val lists = if (wide) listOf(Triple(R.id.listL, R.id.emptyL, "events"), Triple(R.id.listR, R.id.emptyR, "tasks"))
                    else listOf(Triple(R.id.list, R.id.empty, "all"))
        for ((list, empty, col) in lists) {
            val it = Intent(ctx, ListService::class.java).putExtra("col", col).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
            it.data = Uri.parse("calendarwidget://$id/$col") // a different URI per list so Android keeps them apart
            @Suppress("DEPRECATION") v.setRemoteAdapter(list, it)
            v.setEmptyView(list, empty)
            v.setTextViewText(empty, if (Net.signedIn(ctx) || col == "tasks") "" else "Sign in to see your events and tasks.")
            v.setPendingIntentTemplate(list, openApp(ctx, true))
        }
        mgr.updateAppWidget(id, v)
    }
}

/** One line of a list: a section heading, a note, or an item. */
sealed class Line {
    data class Head(val label: String, val wx: Wx?) : Line()
    data class Note(val text: String) : Line()
    data class Row(val it: Item) : Line()
}

fun lines(D: Data, col: String, now: LocalDateTime, wx: Map<String, Wx>): List<Line> {
    val today = keyOf(now.toLocalDate()); val tom = keyOf(now.toLocalDate().plusDays(1))
    val a = itemsOn(D, today, now); val b = itemsOn(D, tom, now)
    fun ev(l: List<Item>) = l.filter { it.kind != Kind.TASK }
    fun tk(l: List<Item>) = l.filter { it.kind == Kind.TASK }
    val out = ArrayList<Line>()
    when (col) {
        "events" -> {
            if (ev(a).isEmpty()) out.add(Line.Note("No more events today")) else ev(a).forEach { out.add(Line.Row(it)) }
            out.add(Line.Head("TOMORROW", wx[tom]))
            if (ev(b).isEmpty()) out.add(Line.Note("No events")) else ev(b).forEach { out.add(Line.Row(it)) }
        }
        "tasks" -> {
            if (tk(a).isEmpty()) out.add(Line.Note("No tasks today")) else tk(a).forEach { out.add(Line.Row(it)) }
            if (tk(b).isNotEmpty()) { out.add(Line.Head("TOMORROW", null)); tk(b).forEach { out.add(Line.Row(it)) } }
        }
        else -> {
            if (a.isEmpty()) out.add(Line.Note("Nothing planned"))
            ev(a).forEach { out.add(Line.Row(it)) }
            if (tk(a).isNotEmpty()) { if (ev(a).isNotEmpty()) out.add(Line.Head("TASKS", null)); tk(a).forEach { out.add(Line.Row(it)) } }
            out.add(Line.Head("TOMORROW", wx[tom]))
            if (b.isEmpty()) out.add(Line.Note("Nothing planned")) else b.forEach { out.add(Line.Row(it)) }
        }
    }
    return out
}

class ListService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(applicationContext, intent.getStringExtra("col") ?: "all")

    class Factory(private val ctx: Context, private val col: String) : RemoteViewsFactory {
        private var L: List<Line> = emptyList(); private var clock = 24
        override fun onCreate() {}
        override fun onDataSetChanged() {
            val D = Data.of(Net.cached(ctx)); clock = D.clock
            L = if (!Net.signedIn(ctx)) emptyList() else lines(D, col, LocalDateTime.now(), Net.weather(ctx, D, false))
        }
        override fun onDestroy() {}
        override fun getCount() = L.size
        override fun getViewTypeCount() = 3
        override fun getItemId(p: Int) = p.toLong()
        override fun hasStableIds() = false
        override fun getLoadingView(): RemoteViews = RemoteViews(ctx.packageName, R.layout.widget_note)
        override fun getViewAt(p: Int): RemoteViews {
            val fill = Intent()
            return when (val l = L.getOrNull(p) ?: Line.Note("")) {
                is Line.Note -> RemoteViews(ctx.packageName, R.layout.widget_note).apply { setTextViewText(R.id.row, l.text); setOnClickFillInIntent(R.id.row, fill) }
                is Line.Head -> RemoteViews(ctx.packageName, R.layout.widget_section).apply {
                    setTextViewText(R.id.label, l.label); Render.wx(this, l.wx); setOnClickFillInIntent(R.id.row, fill)
                }
                is Line.Row -> RemoteViews(ctx.packageName, R.layout.widget_row).apply {
                    val it = l.it
                    setInt(R.id.bar, "setColorFilter", it.color)
                    setViewVisibility(R.id.markO, if (it.kind == Kind.TASK && !it.late) View.VISIBLE else View.GONE)
                    setViewVisibility(R.id.markL, if (it.kind == Kind.TASK && it.late) View.VISIBLE else View.GONE)
                    val t = it.title.ifEmpty { "(no title)" }
                    setTextViewText(R.id.title, if (it.now) SpannableString(t).apply { setSpan(StyleSpan(android.graphics.Typeface.BOLD), 0, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) } else t)
                    val tm = when {
                        it.kind == Kind.EVENT && it.now -> "now"
                        it.kind == Kind.EVENT && it.cont -> "→" + timeLabel(it.f ?: 0, clock)
                        it.kind == Kind.EVENT -> timeLabel(it.s ?: 0, clock)
                        it.kind == Kind.TASK && it.s != null -> timeLabel(it.s, clock)
                        it.kind == Kind.ALLDAY -> "all day"
                        else -> ""
                    }
                    setViewVisibility(R.id.timeN, if (it.now) View.VISIBLE else View.GONE)
                    setViewVisibility(R.id.time, if (!it.now && tm.isNotEmpty()) View.VISIBLE else View.GONE)
                    setTextViewText(if (it.now) R.id.timeN else R.id.time, tm)
                    setOnClickFillInIntent(R.id.row, fill)
                }
            }
        }
    }
}

/** Downloads changes and the forecast, then redraws every widget. */
class RefreshWorker(ctx: Context, p: WorkerParameters) : Worker(ctx, p) {
    override fun doWork(): Result {
        val c = applicationContext
        if (Net.signedIn(c)) {
            try { Net.pull(c); Net.setError(c, null) }
            catch (e: Net.Failure) { Net.setError(c, e.message) }
            catch (e: Exception) { /* offline: keep showing the last data */ }
            try { Net.weather(c, Data.of(Net.cached(c)), true) } catch (e: Exception) {}
        }
        Render.all(c)
        return Result.success()
    }
}

object Refresh {
    const val PERIODIC = "calendar-refresh"
    private const val ONCE = "calendar-refresh-now"
    private val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
    fun schedule(ctx: Context) {
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<RefreshWorker>(15, TimeUnit.MINUTES).build())
    }
    fun now(ctx: Context, policy: ExistingWorkPolicy = ExistingWorkPolicy.REPLACE) {
        WorkManager.getInstance(ctx).enqueueUniqueWork(ONCE, policy,
            OneTimeWorkRequestBuilder<RefreshWorker>().setConstraints(net).build())
    }
}
