package io.github.falapps001.calendarwidget

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

// fixtures.json is produced by running the iPhone widget's JavaScript on the same records,
// so these tests prove the Android widget shows exactly the same things.
class LogicTest {
    private val fx = JSONObject(javaClass.classLoader!!.getResource("fixtures.json")!!.readText())
    private val docs = fx.getJSONObject("docs").let { d -> d.keys().asSequence().associateWith { d.getString(it) } }

    @Test fun itemsMatchTheIphoneWidget() {
        val D = Data.of(docs); val cases = fx.getJSONArray("cases")
        for (i in 0 until cases.length()) {
            val c = cases.getJSONObject(i)
            val exp = (0 until c.getJSONArray("items").length()).map { c.getJSONArray("items").getString(it) }
            val got = itemsOn(D, c.getString("k"), LocalDateTime.parse(c.getString("now"))).map {
                listOf(it.kind.name.lowercase(), it.title, "#%06x".format(it.color and 0xFFFFFF), it.s?.toString() ?: "", it.f?.toString() ?: "", it.cont, it.now, it.late).joinToString("|")
            }
            assertEquals("day ${c.getString("k")} at ${c.getString("now")}", exp, got)
        }
    }

    @Test fun prayerTimesMatch() {
        val ps = fx.getJSONArray("prayers")
        for (i in 0 until ps.length()) {
            val p = ps.getJSONObject(i); val l = p.getJSONObject("loc")
            val exp = (0 until p.getJSONArray("p").length()).map { p.getJSONArray("p").getString(it) }
            val got = Prayer.times(p.getString("k"), Loc(l.getString("name"), l.getString("region"), l.getDouble("lat"), l.getDouble("lon")), ZoneId.of("Asia/Jakarta"))
                .map { "${it.name}|${it.min}" }
            assertEquals("${l.getString("name")} ${p.getString("k")}", exp, got)
        }
    }

    @Test fun weatherParsing() {
        val w = parseWeather(JSONObject("""{"daily":{"time":["2026-12-03","2026-12-04"],"weather_code":[61,2],"temperature_2m_max":[15.2,13.6],"temperature_2m_min":[9.6,6.8],"precipitation_probability_max":[80,null]}}"""))
        assertEquals(Wx(61, 15, 10, 80), w["2026-12-03"]); assertEquals(Wx(2, 14, 7, null), w["2026-12-04"])
        assertEquals(w, weatherFromJson(JSONObject(weatherToJson(w).toString())))
    }

    @Test fun listsKeepTasksVisible() {
        val D = Data.of(docs); val now = LocalDateTime.parse("2026-12-03T14:20")
        val all = lines(D, "all", now, emptyMap())
        val heads = all.filterIsInstance<Line.Head>().map { it.label }
        assertEquals(listOf("TASKS", "TOMORROW"), heads)
        val tasks = lines(D, "tasks", now, emptyMap()).filterIsInstance<Line.Row>().map { it.it.title }
        assert(tasks.containsAll(listOf("Groceries", "Pay bill", "Water plants"))) { tasks.toString() }
    }
}
