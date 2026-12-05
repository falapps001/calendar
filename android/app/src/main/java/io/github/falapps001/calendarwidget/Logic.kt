package io.github.falapps001.calendarwidget

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalDateTime

// The same rules as the Calendar web app (app.js), so the widget shows exactly the same occurrences.
// Dates are 'YYYY-MM-DD' strings; weekday numbers follow JavaScript (0 = Sunday).

fun dayOf(k: String): LocalDate = LocalDate.parse(k)
fun keyOf(d: LocalDate): String = d.toString()
fun dayNum(k: String): Long = dayOf(k).toEpochDay()
fun jsDow(d: LocalDate): Int = d.dayOfWeek.value % 7
fun toMin(t: String?): Int {
    if (t.isNullOrEmpty()) return 0
    val p = t.split(":"); return p[0].toInt() * 60 + p[1].toInt()
}

private fun JSONObject.s(k: String): String = if (has(k) && !isNull(k)) optString(k, "") else ""
private fun JSONObject.i(k: String, def: Int = 0): Int = if (has(k) && !isNull(k)) optInt(k, def) else def
private fun JSONObject.b(k: String): Boolean = has(k) && !isNull(k) && optBoolean(k, false)
private fun JSONObject.strs(k: String): List<String> {
    val a = optJSONArray(k) ?: return emptyList(); return (0 until a.length()).map { a.optString(it) }
}
private fun JSONObject.ints(k: String): List<Int> {
    val a = optJSONArray(k) ?: return emptyList(); return (0 until a.length()).map { a.optInt(it) }
}

/** A repeat rule; for events date = first day, for tasks date = series start (r0 or plan/due). */
data class Rule(
    val date: String, val repeat: String, val days: List<Int>, val interval: Int, val mode: String,
    val endType: String, val until: String, val count: Int, val ex: List<String>
) {
    companion object {
        fun of(o: JSONObject, date: String) = Rule(
            date, o.s("repeat").ifEmpty { "none" }, o.ints("days"), o.i("interval", 1), o.s("mode"),
            o.s("endType"), o.s("until"), o.i("count"), o.strs("ex")
        )
    }

    private fun ruleDays() = if (days.isNotEmpty()) days else listOf(jsDow(dayOf(date)))

    fun match(k: String): Boolean {
        val d = dayOf(k); val b = dayOf(date); val iv = maxOf(1, interval)
        return when (repeat) {
            "daily" -> iv == 1 || (dayNum(k) - dayNum(date)) % iv == 0L
            "weekdays" -> jsDow(d) in 1..5
            "weekly" -> jsDow(d) == jsDow(b)
            "monthly" -> {
                val md = (d.year - b.year) * 12 + d.monthValue - b.monthValue
                if (md % iv != 0) false
                else when (mode.ifEmpty { "date" }) {
                    "date" -> d.dayOfMonth == b.dayOfMonth
                    "nth" -> jsDow(d) == jsDow(b) && (d.dayOfMonth + 6) / 7 == (b.dayOfMonth + 6) / 7
                    else -> jsDow(d) == jsDow(b) && d.dayOfMonth + 7 > d.lengthOfMonth()
                }
            }
            "yearly" -> d.dayOfMonth == b.dayOfMonth && d.monthValue == b.monthValue && (d.year - b.year) % iv == 0
            "custom" -> {
                if (jsDow(d) !in ruleDays()) false
                else if (iv == 1) true
                else {
                    fun mon(x: String) = dayNum(x) - ((jsDow(dayOf(x)) + 6) % 7)
                    Math.round((mon(k) - mon(date)) / 7.0) % iv == 0L
                }
            }
            else -> false
        }
    }

    private val last: String by lazy {
        var n = 0; var d = dayOf(date); var l = date; var i = 0
        while (i < 20000 && n < count) { val k = keyOf(d); if (match(k)) { n++; l = k }; d = d.plusDays(1); i++ }
        l
    }

    fun occurs(k: String): Boolean {
        if (date.isEmpty() || k < date) return false
        if (k in ex) return false
        if (repeat == "none") return k == date
        if (endType == "date" && until.isNotEmpty() && k > until) return false
        if (endType == "count" && count > 0 && k > last) return false
        return match(k)
    }
}

data class Cat(val id: String, val color: String, val archived: Boolean)

data class Event(
    val id: String, val title: String, val cat: String, val color: String, val date: String,
    val allDay: Boolean, val start: String, val finish: String, val end: String, val endDate: String, val rule: Rule
) {
    companion object {
        fun of(o: JSONObject) = Event(
            o.s("id"), o.s("title"), o.s("cat"), o.s("color"), o.s("date"), o.b("allDay"),
            o.s("start"), o.s("finish"), o.s("end"), o.s("endDate"), Rule.of(o, o.s("date"))
        )
    }
    val adSpan: Int get() = if (allDay && end.isNotEmpty() && end > date) (dayNum(end) - dayNum(date)).toInt() else 0
    val spanOf: Int get() {
        if (allDay) return 0
        if (endDate.isNotEmpty() && endDate > date) return (dayNum(endDate) - dayNum(date)).toInt()
        return if (start.isNotEmpty() && finish.isNotEmpty() && toMin(finish) < toMin(start)) 1 else 0
    }
}

data class Task(
    val id: String, val title: String, val cat: String, val color: String, val plan: String, val due: String,
    val done: Boolean, val timed: Boolean, val planT: String, val dueT: String, val rule: Rule
) {
    companion object {
        fun of(o: JSONObject): Task {
            val w = o.s("plan").ifEmpty { o.s("due") }
            return Task(
                o.s("id"), o.s("title"), o.s("cat"), o.s("color"), o.s("plan"), o.s("due"), o.b("done"),
                o.has("allDay") && !o.isNull("allDay") && !o.optBoolean("allDay", true), o.s("planT"), o.s("dueT"),
                Rule.of(o, o.s("r0").ifEmpty { w })
            )
        }
    }
    val whenK: String get() = plan.ifEmpty { due }
    val repeats: Boolean get() = rule.repeat != "none" && whenK.isNotEmpty() && !done
    val time: String get() = if (timed) (if (plan.isNotEmpty()) planT else dueT) else ""
}

data class Loc(val name: String, val region: String, val lat: Double, val lon: Double)

data class Data(
    val events: List<Event>, val tasks: List<Task>, val cats: List<Cat>,
    val clock: Int, val weather: Boolean, val prayer: Boolean, val loc: Loc?
) {
    companion object {
        /** docs: Firestore document id ("events:abc") -> the record's JSON text. */
        fun of(docs: Map<String, String>): Data {
            val ev = ArrayList<Event>(); val tk = ArrayList<Task>(); val cs = ArrayList<Cat>(); var st = JSONObject()
            for ((id, j) in docs) {
                val o = try { JSONObject(j) } catch (e: Exception) { continue }
                when (id.substringBefore(':')) {
                    "events" -> ev.add(Event.of(o)); "tasks" -> tk.add(Task.of(o))
                    "cats" -> cs.add(Cat(o.s("id"), o.s("color"), o.b("archived")))
                    "settings" -> st = o
                }
            }
            val lo = st.optJSONObject("loc")
            val loc = if (lo != null && lo.has("lat") && !lo.isNull("lat"))
                Loc(lo.s("name"), lo.s("region"), lo.optDouble("lat"), lo.optDouble("lon")) else null
            return Data(
                ev, tk, cs, if (st.i("clock", 24) == 12) 12 else 24,
                !(st.has("weather") && st.opt("weather") == false),
                st.optJSONObject("hol")?.optBoolean("pr", false) ?: false, loc
            )
        }
    }
}

enum class Kind { ALLDAY, EVENT, TASK }

data class Item(
    val kind: Kind, val title: String, val color: Int, val s: Int? = null, val f: Int? = null,
    val cont: Boolean = false, val now: Boolean = false, val late: Boolean = false, val sort: Int = 0
)

fun parseColor(hex: String): Int? {
    if (!Regex("^#[0-9a-fA-F]{6}$").matches(hex)) return null
    return (0xFF000000 or hex.substring(1).toLong(16)).toInt()
}

/** Everything to show on day k. now = the current time (past events of today are left out). */
fun itemsOn(D: Data, k: String, now: LocalDateTime): List<Item> {
    val cats = D.cats.associateBy { it.id }
    fun hidden(id: String) = cats[id]?.archived == true
    fun colorOf(own: String, cat: String) = parseColor(own)
        ?: parseColor(cats[cat]?.color ?: D.cats.firstOrNull()?.color ?: "") ?: 0xFF8B94A7.toInt()
    val td = keyOf(now.toLocalDate()); val isToday = k == td; val nowM = now.hour * 60 + now.minute
    val out = ArrayList<Item>()
    for (e in D.events) {
        if (hidden(e.cat)) continue
        val n = if (e.allDay) e.adSpan else e.spanOf
        for (j in 0..n) {
            if (!e.rule.occurs(keyOf(dayOf(k).minusDays(j.toLong())))) continue
            if (e.allDay) { out.add(Item(Kind.ALLDAY, e.title, colorOf(e.color, e.cat), sort = -1)); break }
            val s = if (j > 0) 0 else toMin(e.start); val f = if (j == n) toMin(e.finish) else 1440
            if (isToday && f <= nowM && s != f) break // already over
            out.add(Item(Kind.EVENT, e.title, colorOf(e.color, e.cat), s, f, j > 0, isToday && s <= nowM && nowM < f, sort = s))
            break
        }
    }
    for (t in D.tasks) {
        if (t.done || hidden(t.cat)) continue
        val w = t.whenK
        var show = w == k || (isToday && w.isNotEmpty() && w < td)
        if (!show && t.repeats && k > w && t.rule.occurs(k)) show = true
        if (!show) continue
        val tm = t.time
        out.add(Item(Kind.TASK, t.title, colorOf(t.color, t.cat), if (tm.isNotEmpty()) toMin(tm) else null,
            late = isToday && w < td, sort = if (tm.isNotEmpty()) toMin(tm) else 1500))
    }
    return out.sortedWith(compareBy<Item> { it.sort }.thenBy { it.title })
}

fun timeLabel(m0: Int, clock: Int): String {
    val m = ((m0 % 1440) + 1440) % 1440; val h = m / 60; val mi = "%02d".format(m % 60)
    return if (clock == 12) "${if (h % 12 == 0) 12 else h % 12}:$mi${if (h < 12) "a" else "p"}" else "%02d:%s".format(h, mi)
}

// ---------- prayer times (same as prayer.js; Kemenag in Indonesia, MWL elsewhere) ----------
object Prayer {
    private fun rad(d: Double) = Math.toRadians(d); private fun deg(r: Double) = Math.toDegrees(r)
    private fun fix(a: Double, b: Double): Double { val x = a - b * Math.floor(a / b); return if (x < 0) x + b else x }
    private fun sin(d: Double) = Math.sin(rad(d)); private fun cos(d: Double) = Math.cos(rad(d)); private fun tan(d: Double) = Math.tan(rad(d))
    private fun asin(x: Double) = deg(Math.asin(x)); private fun acos(x: Double) = deg(Math.acos(x.coerceIn(-1.0, 1.0)))
    private fun atan2(y: Double, x: Double) = deg(Math.atan2(y, x)); private fun acot(x: Double) = deg(Math.atan(1 / x))
    private fun julian(y0: Int, m0: Int, d: Int): Double {
        var y = y0; var m = m0; if (m <= 2) { y -= 1; m += 12 }
        val a = Math.floor(y / 100.0); val b = 2 - a + Math.floor(a / 4)
        return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5
    }
    private fun sun(jd: Double): Pair<Double, Double> {
        val dd = jd - 2451545.0; val g = fix(357.529 + 0.98560028 * dd, 360.0); val q = fix(280.459 + 0.98564736 * dd, 360.0)
        val l = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360.0); val e = 23.439 - 0.00000036 * dd
        val ra = atan2(cos(e) * sin(l), cos(l)) / 15
        return asin(sin(e) * sin(l)) to (q / 15 - fix(ra, 24.0))
    }
    fun kemenag(loc: Loc): Boolean {
        val r = loc.region.lowercase()
        if (r.contains("indonesia")) return true
        if (r.isNotEmpty()) return false
        return loc.lat > -11.5 && loc.lat < 6.5 && loc.lon > 94.5 && loc.lon < 141.5
    }
    data class P(val name: String, val min: Int)

    /** Minutes after local midnight (device time zone) of day k. */
    fun times(k: String, loc: Loc, zone: java.time.ZoneId = java.time.ZoneId.systemDefault()): List<P> {
        val km = kemenag(loc); val fajrA = if (km) 20.0 else 18.0; val ishaA = if (km) 18.0 else 17.0; val ih = if (km) 2 else 0
        val d0 = dayOf(k); val lat = loc.lat; val lon = loc.lon
        val jd0 = julian(d0.year, d0.monthValue, d0.dayOfMonth) - lon / (15 * 24)
        fun at(t: Double) = sun(jd0 + t / 24)
        fun mid(t: Double) = fix(12 - at(t).second, 24.0)
        fun angleT(a: Double, t: Double, ccw: Boolean): Double {
            val decl = at(t).first
            val tt = acos((-sin(a) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15
            return mid(t) + if (ccw) -tt else tt
        }
        fun asrT(f: Double, t: Double): Double { val decl = at(t).first; return angleT(-acot(f + tan(Math.abs(lat - decl))), t, false) }
        var fajr = 5.0; var dhuhr = 12.0; var asr = 13.0; var maghrib = 18.0; var isha = 18.0
        repeat(2) {
            val nf = angleT(fajrA, fajr, true); val nd = mid(dhuhr); val na = asrT(1.0, asr)
            val nm = angleT(0.833, maghrib, false); val ni = angleT(ishaA, isha, false)
            fajr = nf; dhuhr = nd; asr = na; maghrib = nm; isha = ni
        }
        val base = d0.atStartOfDay(zone).toInstant().toEpochMilli()
        val utc0 = d0.toEpochDay() * 86400000L
        fun toM(h: Double): Int? {
            if (h.isNaN()) return null
            var ms = utc0 + (h - lon / 15) * 3600000 + ih * 60000
            ms = if (km) Math.ceil(ms / 60000) * 60000 else Math.round(ms / 60000).toDouble() * 60000
            return Math.round((ms - base) / 60000).toInt()
        }
        return listOf("Subuh" to fajr, "Dhuhur" to dhuhr, "Ashar" to asr, "Maghrib" to maghrib, "Isya" to isha)
            .mapNotNull { (n, h) -> toM(h)?.let { P(n, it) } }
    }

    /** The next prayer from now (tomorrow's Subuh after Isya). */
    fun next(loc: Loc, now: LocalDateTime): P? {
        val nowM = now.hour * 60 + now.minute
        return times(keyOf(now.toLocalDate()), loc).firstOrNull { it.min > nowM }
            ?: times(keyOf(now.toLocalDate().plusDays(1)), loc).firstOrNull()
    }
}

// ---------- weather ----------
data class Wx(val code: Int, val max: Int, val min: Int, val rain: Int?)

fun wmo(c: Int): String = when {
    c == 0 -> "☀️"; c == 1 || c == 2 -> "⛅"; c == 3 -> "☁️"; c == 45 || c == 48 -> "🌫️"
    c in 51..67 || c in 80..82 -> "☔"; c in 71..77 || c == 85 || c == 86 -> "❄️"; c >= 95 -> "⛈️"
    else -> "☁️"
}

fun parseWeather(j: JSONObject): Map<String, Wx> {
    val d = j.optJSONObject("daily") ?: return emptyMap()
    val t = d.optJSONArray("time") ?: return emptyMap()
    val c = d.optJSONArray("weather_code"); val mx = d.optJSONArray("temperature_2m_max")
    val mn = d.optJSONArray("temperature_2m_min"); val p = d.optJSONArray("precipitation_probability_max")
    val out = LinkedHashMap<String, Wx>()
    for (i in 0 until t.length()) {
        if (mx == null || mx.isNull(i)) continue
        out[t.getString(i)] = Wx(c?.optInt(i) ?: 3, Math.round(mx.getDouble(i)).toInt(), Math.round(mn!!.getDouble(i)).toInt(),
            if (p == null || p.isNull(i)) null else p.getInt(i))
    }
    return out
}

fun weatherToJson(m: Map<String, Wx>): JSONObject {
    val o = JSONObject()
    for ((k, w) in m) o.put(k, JSONArray().put(w.code).put(w.max).put(w.min).put(w.rain ?: JSONObject.NULL))
    return o
}

fun weatherFromJson(o: JSONObject?): Map<String, Wx> {
    if (o == null) return emptyMap()
    val out = HashMap<String, Wx>()
    for (k in o.keys()) {
        val a = o.optJSONArray(k) ?: continue
        out[k] = Wx(a.optInt(0), a.optInt(1), a.optInt(2), if (a.isNull(3)) null else a.optInt(3))
    }
    return out
}
